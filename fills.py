"""Offline coverage audit for one fixed-size, uncorrected stock order."""
import argparse
import json
import re
import sys
from decimal import Decimal, localcontext
from pathlib import Path


def number(value):
    raw = str(value)
    if not re.fullmatch(r'[0-9]{1,30}(?:\.[0-9]{1,24})?', raw):
        raise ValueError("expected unsigned decimal")
    return Decimal(raw)


def fmt(value):
    whole, _, fraction = format(value, 'f').partition('.')
    return (whole + '.' + fraction.rstrip('0')).rstrip('.')


def load_page(text):
    page = json.loads(text, parse_float=Decimal)
    if not isinstance(page, list) or not all(isinstance(r, dict) for r in page):
        raise ValueError("expected an array of activities")
    return page


def audit(pages, order=None):
    with localcontext() as context:
        context.prec = 72
        return _audit(pages, order)


def _audit(pages, order):
    records = [(f'P{p}R{i}', r) for p, page in enumerate(pages, 1)
               for i, r in enumerate(page, 1)]
    if any(not isinstance(r.get('order_id'), str) or not r['order_id'].strip()
           for _, r in records):
        raise ValueError('missing order_id; use FILL pages from one account')
    orders = {r['order_id'] for _, r in records}
    if order is None:
        if len(orders) > 1:
            raise ValueError('multiple orders; select one with --order')
        order = next(iter(orders), None)
    selected = [(ref, r) for ref, r in records if r['order_id'] == order]
    report = dict(state='insufficient', selected=len(selected),
                  excluded=len(records)-len(selected), duplicates=[], findings=[], evidence=[])
    notes = report['findings']
    if not selected:
        notes.append('No matching rows. Check order selection, time filters and pagination.')
        return report
    seen, sizes, intervals = {}, set(), []
    missing = False
    for field in ('account_id', 'symbol', 'side'):
        if len({str(r[field]) for _, r in selected if r.get(field)}) > 1:
            notes.append('Inconsistent '+field+'. Separate sources before comparing.')
    for ref, r in selected:
        if r.get('activity_type') != 'FILL' or r.get('type') not in ('fill', 'partial_fill'):
            notes.append(f'{ref}: unsupported activity. Check for corrections or replacements.')
            continue
        identity = r.get('id')
        if not isinstance(identity, str) or not identity.strip():
            missing = True
            notes.append(f'{ref}: missing activity ID. Cannot verify uniqueness.')
            continue
        if identity in seen:
            first, original = seen[identity]
            if r == original:
                report['duplicates'].append([first, ref])
            else:
                notes.append(f'{first} and {ref}: same activity ID with different content.')
            continue
        seen[identity] = (ref, r)
        try:
            qty, total, left = (number(r.get(k)) for k in ('qty','cum_qty','leaves_qty'))
            if not 0 < qty <= total or (r['type'] == 'fill') != (left == 0):
                raise ValueError
        except ValueError:
            notes.append(f'{ref}: invalid or inconsistent fill quantities.')
            continue
        sizes.add(total + left)
        intervals.append((total - qty, total, ref))
    if len(sizes) > 1:
        notes.append('Order size changes across rows. Check replacements or corrections.')
    if notes:
        report['state'] = 'insufficient' if missing and all('missing activity ID' in n for n in notes) else 'conflict'
        return report
    end = Decimal(0)
    previous = None
    gaps = []
    for start, total, ref in sorted(intervals):
        report['evidence'].append(dict(row=ref, start=fmt(start), end=fmt(total)))
        if start < end:
            report['state'] = 'conflict'
            notes.append(f'{previous} and {ref}: overlapping quantities under distinct IDs. Review both rows.')
            return report
        if start > end:
            gaps.append(dict(start=fmt(end), end=fmt(start), before=ref, after=previous))
        previous, end = ref, total
    covered = sum(b-a for a,b,_ in intervals)
    report.update(state='gap' if gaps else 'covered', documented=fmt(covered),
                  observed=fmt(end), uncovered=fmt(end-covered), gaps=gaps,
                  order_size=fmt(sizes.pop()))
    if gaps:
        notes.append('Check date filters and fetch remaining pages using the original last activity ID. A gap alone does not prove a lost execution.')
    if end < Decimal(report['order_size']):
        notes.append('Only partial fills observed. Final order status unknown.')
    return report


def markdown(report):
    lines = ['# Fill coverage · '+report['state'],
             f"Selected {report['selected']} rows. Excluded {report['excluded']} other rows."]
    if 'observed' in report:
        lines.extend([f"Documented {report['documented']} of {report['observed']} observed shares. "
                      f"Uncovered {report['uncovered']}. Order size {report['order_size']}."]
                     + [f"- Gap ({g['start']}, {g['end']}] between {g['after'] or 'zero'} and {g['before']}"
                        for g in report['gaps']])
    lines.extend(f'- {b} repeats {a}. Counted once.' for a,b in report['duplicates'])
    lines.extend('- '+msg for msg in report['findings'])
    if report['evidence']:
        lines.extend(['', '## Quantity intervals (not execution times)', '',
                      '| Page / row | From (exclusive) | To (inclusive) |','|---|---:|---:|'])
        lines.extend(f"| {r['row']} | {r['start']} | {r['end']} |" for r in report['evidence'])
    return '\n'.join(lines)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pages', nargs='+', help='JSON arrays, one per page, or - for stdin')
    parser.add_argument('--order', help='exact order_id if multiple orders are present')
    parser.add_argument('--json', action='store_true', help='emit machine-readable report')
    args = parser.parse_args()
    try:
        pages = [load_page(sys.stdin.read() if path == '-' else Path(path).read_text(encoding='utf-8'))
                 for path in args.pages]
        report = audit(pages, args.order)
    except (OSError, UnicodeError):
        parser.error('Cannot read input as UTF-8.')
    except ValueError as exc:
        parser.error(str(exc))
    print(json.dumps(report, indent=2) if args.json else markdown(report))
    return 0 if report['state'] == 'covered' else 1


if __name__ == '__main__':
    sys.exit(main())
