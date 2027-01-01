"""Compare two activity captures and optionally reconcile a saved order. Offline only."""
import argparse
import json
from datetime import datetime, timezone
from decimal import Decimal, localcontext
from pathlib import Path

from fills import audit, fmt, number

PENDING = {'pending_cancel', 'pending_replace'}
STATES = PENDING | {'new', 'filled', 'partially_filled', 'accepted', 'pending_new',
                    'canceled', 'expired', 'rejected', 'done_for_day', 'replaced'}


def stamp(value):
    if value is None:
        return None
    try:
        t = datetime.fromisoformat(value)
        if t.tzinfo is None:
            raise ValueError
        return t.astimezone(timezone.utc)
    except (TypeError, ValueError, OverflowError):
        raise ValueError('Use ISO timestamps with a timezone.') from None


def unpack(source):
    if isinstance(source, list):
        source = {'pages': [source]}
    if not isinstance(source, dict) or not isinstance(source.get('pages'), list):
        raise ValueError('Expected an activity array or an object containing pages.')
    rows = {}
    for p, page in enumerate(source['pages'], 1):
        if not isinstance(page, list):
            raise ValueError('Each page must be an array.')
        for i, row in enumerate(page, 1):
            if not isinstance(row, dict) or not isinstance(row.get('order_id'), str):
                raise ValueError(f'Invalid activity at P{p}R{i}.')
            rows[f'P{p}R{i}'] = row
    if source.get('environment') not in (None, 'paper', 'live'):
        raise ValueError('Environment must be paper or live.')
    return source, rows


def choose(value, target):
    if value is None:
        return {}, None
    if isinstance(value, dict) and 'order' in value:
        meta, value = value, value['order']
    else:
        meta = {}
    orders = value if isinstance(value, list) else [value]
    if not all(isinstance(o, dict) for o in orders):
        raise ValueError('Invalid order input.')
    matches = [o for o in orders if o.get('id') == target]
    if len(matches) != 1:
        raise ValueError('Expected exactly one matching order ID in the order export.')
    return meta, matches[0]


def reconcile(order, report, comparable):
    if order is None:
        return dict(state='not supplied', notes=['Add an order snapshot to check its status.'])
    status = order.get('status')
    if not isinstance(status, str) or status not in STATES:
        raise ValueError('Missing or unsupported order status.')
    size, filled = number(order.get('qty')), number(order.get('filled_qty'))
    if size <= 0 or filled > size:
        raise ValueError('Invalid order quantity or filled_qty.')
    result = dict(status=status, filled=fmt(filled), size=fmt(size), notes=[])
    notes = result['notes']
    if (status == 'replaced' or order.get('replaces') or order.get('replaced_by')
            or order.get('legs') or order.get('order_class') not in (None, '', 'simple')):
        notes.append('Check related orders separately. This comparison assumes one fixed-size order.')
        return dict(result, state='unsupported')
    if status in PENDING:
        notes.append('A request is pending. Look for the final response and any intervening fills.')
    observed = report.get('observed')
    if observed is None:
        notes.append('No reliable B total. Missing rows do not establish zero executions.')
        return dict(result, state='unverified')
    if size != Decimal(report['order_size']):
        notes.append('Order size differs from activity evidence. Verify the order chain.')
        return dict(result, state='conflict')
    delta = filled - Decimal(observed)
    result['delta'] = fmt(delta)
    if delta:
        notes.append('Order filled_qty minus B cumulative is '+fmt(delta)+'. Compare capture times and refresh both sources.')
    if status in {'new', 'accepted', 'pending_new', 'rejected'}:
        notes.append('Order status does not explain the observed executions. Check the timestamped response.')
    if ((status == 'filled' and filled != size)
            or (status == 'partially_filled' and not 0 < filled < size)
            or (status in {'canceled', 'expired'} and filled == size)):
        notes.append('Status and quantity disagree within the order snapshot.')
    if len(notes) > int(status in PENDING):
        state = 'discrepancy'
    elif status in PENDING:
        state = 'pending'
    elif not comparable:
        state = 'unverified'
        notes.append('Totals agree numerically. Verify capture time, environment and account.')
    else:
        state = 'consistent'
        notes.append('Status and cumulative quantity fit B at capture time. Check detail coverage separately.')
    return dict(result, state=state)


def compare(before, after, orders=None, target=None):
    with localcontext() as ctx:
        ctx.prec = 72
        return _compare(before, after, orders, target)


def _compare(before, after, orders, target):
    a, left = unpack(before)
    b, right = unpack(after)
    ids = {row['order_id'] for rows in (left, right) for row in rows.values()}
    if not target:
        if len(ids) != 1:
            raise ValueError('Specify one exact order ID for empty or mixed exports.')
        target = next(iter(ids))
    meta, order = choose(orders, target)
    rows = [r for batch in (left, right) for r in batch.values() if r['order_id'] == target]
    for field, sources in [('account', [a,b,meta]), ('environment', [a,b,meta]),
                           *[(f, rows + [order or {}]) for f in ('symbol','side','account_id')]]:
        values = [s[field] for s in sources if s.get(field) is not None]
        if any(not isinstance(v, str) or not v.strip() for v in values) or len(set(values)) > 1:
            raise ValueError('Invalid or inconsistent '+field+'. Check the source files.')
    ta, tb, to = [stamp(s.get('captured_at')) for s in (a,b,meta)]
    if ta and tb and ta > tb:
        raise ValueError('Capture A is later than B. Swap the inputs.')
    warnings = []
    if not (ta and tb and ta < tb):
        warnings.append('Capture chronology unverified. A and B refer to input order.')
    if not all(s.get(f) for s in (a,b) for f in ('environment','account')):
        warnings.append('Confirm both files came from the same account and environment.')
    if not all(s.get('pages_complete') is True for s in (a,b)):
        warnings.append('Pagination incomplete or unknown. Check the original page cursors.')
    if not a.get('query') or not b.get('query') or a['query'] != b['query']:
        warnings.append('Query filters differ or are unknown. Check date boundaries and filters.')
    if order and (not tb or not to or tb != to):
        warnings.append('Order and B capture times differ or are missing. A difference may reflect timing.')
    reports = [audit(s['pages'],target) for s in (a,b)]
    if len({r['order_size'] for r in reports if 'order_size' in r}) > 1:
        raise ValueError('Order size changed between captures. Review replacements.')
    def index(batch):
        entries = {}
        for ref, row in batch.items():
            if row['order_id']==target and isinstance(row.get('id'),str) and row['id'].strip():
                entries.setdefault(row['id'],(ref,row))
        return entries
    ia, ib = index(left), index(right)
    changes = []
    counts = dict(added=0, absent=0, changed=0, same=0)
    valid = all(r['state'] not in ('conflict','insufficient') or not r['selected'] for r in reports)
    if valid:
        for key in dict.fromkeys([*ia,*ib]):
            ar, old = ia.get(key,(None,None))
            br, new = ib.get(key,(None,None))
            kind = ('added' if not old else 'absent' if not new else
                    'same' if old == new else 'changed')
            counts[kind] += 1
            changes.append(dict(kind=kind, a=ar, b=br,
                                qty_a=fmt(number(old['qty'])) if old else None,
                                qty_b=fmt(number(new['qty'])) if new else None))
        if counts['changed']:
            warnings.append('Same ID with changed content. Inspect both original rows before merging.')
        if counts['absent']:
            warnings.append('Rows absent from B are not proof of deletion.')
    else:
        counts = None
        warnings.append('Resolve invalid or ambiguous activities before comparing IDs.')
    comparable = bool(tb and to == tb and all(s.get(f) for s in (b,meta)
                                              for f in ('account','environment')))
    check = reconcile(order,reports[1],comparable)
    if counts and counts['changed'] and check['state']=='consistent':
        check['state']='review'
        check['notes'].append('An activity changed between captures. Review the source records.')
    return dict(a=reports[0],b=reports[1],counts=counts,changes=changes,order=check,
                captured=[t.isoformat() if t else None for t in (ta,tb,to)],
                warnings=warnings,finality='Two captures cannot establish finality.')


def render(r):
    lines=['# Snapshot comparison',r['finality']]
    for i,k in enumerate(('a','b')):
        s=r[k]
        lines.append(f"\n{k.upper()} · {r['captured'][i] or 'time unknown'} · {s['state']} · "
                     f"documented {s.get('documented','?')} / cumulative {s.get('observed','?')}")
        lines.extend(s['findings'])
        lines.extend(f"Gap ({g['start']}, {g['end']}] before {g['before']}" for g in s.get('gaps',[]))
        lines.extend(f'{y} repeats {x}' for x,y in s['duplicates'])
    for item in r['changes']:
        lines.append(f"{item['kind']} · A {item['a'] or '-'} ({item['qty_a'] or '-'}) → B {item['b'] or '-'} ({item['qty_b'] or '-'})")
    o=r['order']
    lines.append(f"\nOrder · {r['captured'][2] or 'time unknown'} · {o['state']} · {o.get('status','—')} · filled {o.get('filled','?')}")
    return '\n'.join(lines+o['notes']+r['warnings'])


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('before',type=Path)
    cli.add_argument('after',type=Path)
    cli.add_argument('--orders',type=Path)
    cli.add_argument('--order')
    cli.add_argument('--json',action='store_true')
    args=cli.parse_args()
    try:
        report=compare(*(json.loads(f.read_text(encoding='utf8'),parse_float=Decimal) if f else None
                         for f in (args.before,args.after,args.orders)),target=args.order)
    except (OSError,ValueError) as e:
        cli.error(str(e))
    print(json.dumps(report,indent=2) if args.json else render(report))
