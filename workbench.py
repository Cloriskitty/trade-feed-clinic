"""Loopback-only interface. No data is stored or forwarded."""
import json
from decimal import Decimal
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from compare import compare

ROOT = Path(__file__).parent
ADDRESS = ('127.0.0.1', 8766)
ASSETS = {**{'/'+name:(name,'text/html' if name.endswith('.html') else 'text/css' if name.endswith('.css') else 'text/javascript')
             for name in ('session.js','reader.js','studio.js','studio.css','fixtures.js','trace.html')},
          '/agent.html':('agent.html','text/html'), '/agent.js':('agent.js','text/javascript'),
          '/agent.css':('agent.css','text/css'), '/inspect.js':('inspect.js','text/javascript'),
          '/index.html':('index.html','text/html'), '/':('index.html','text/html'), '/desk.js':('desk.js','text/javascript'),
          '/desk.css':('desk.css','text/css')}


def cases():
    def capture(t,rows,complete=True):
        return dict(captured_at=t,environment='paper',account='demo',query={'scope':'all'},
                    pages_complete=complete,pages=[rows])

    def row(key,qty,total,size):
        return dict(id=key,order_id='example',activity_type='FILL',
                    type='fill' if total==size else 'partial_fill',qty=str(qty),
                    cum_qty=str(total),leaves_qty=str(size-total))

    def case(title,detail,source,date,first,last,size,filled,status,complete=True):
        a=capture(date+'T20:00:00Z',first,complete)
        b=capture(date+'T20:05:00Z',last,complete)
        order=dict(id='example',qty=str(size),filled_qty=str(filled),status=status)
        return dict(title=title,detail=detail,source=source,a=a,b=b,
                    orders=dict(captured_at=b['captured_at'],account='demo',environment='paper',order=order))
    pub=json.loads((ROOT/'examples/issue170.json').read_text())
    forum=json.loads((ROOT/'examples/forum13652.json').read_text())
    one=row('e1',95,95,100)
    two=row('e2',5,100,100)
    partial=row('e3',4,4,10)
    return [
        case('Filled, still new','An earlier export shows 95 shares. Compare the later fills with an order still marked new.',
             'Synthetic · Dec 8 and 9 scenarios combined. No original account logs.',
             '2026-12-09',[one],[one,two],100,0,'new'),
        case('Later fill appears','A second export now accounts for all 100 shares. Can we infer when the last fill occurred?',
             'Synthetic · Dec 9 activity completeness question. Capture times are illustrative.',
             '2026-12-09',[one],[one,two],100,100,'filled'),
        case('Missing 50 shares','One execution is hidden from the second export. The cumulative quantity still looks right.',
             'Public issue #170 · A preserves published quantities. B omits row 4. Order and capture metadata simulated.',
             '2021-01-27',pub,pub[:3]+pub[4:],1000,1000,'filled',False),
        case('Reordered fills','Same six activities, different response order. A repeated row should count only once.',
             'Public issue #170 · A preserves published quantities. B reordered with one replay. Order and metadata simulated.',
             '2021-01-27',pub,list(reversed(pub))+[pub[0]],1000,1000,'filled'),
        case('Partial history','A page starts 37 shares into the order. Looking twice at the same page cannot close that gap.',
             'Public forum #13652 · Both inputs repeat the published two-row example. Order and metadata simulated.',
             '2024-01-12',forum,forum,'42.534308929','42.534308929','filled',False),
        case('Replacement pending','The order is awaiting replacement. A request does not show how the order ended.',
             'Synthetic · Dec 15 replacement scenario. No original order payload.',
             '2026-12-15',[partial],[partial],10,4,'pending_replace'),
        case('Cancel requested','A partial fill appears while cancellation is pending. The actual event sequence is unknown.',
             'Synthetic · Dec 16 cancellation question. No original event stream.',
             '2026-12-16',[],[partial],10,4,'pending_cancel'),
    ]


class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):
        pass

    def send(self,data,mime='application/json',status=200):
        if mime=='application/json':
            data=json.dumps(data).encode()
        self.send_response(status)
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'")
        self.send_header('Content-Type',mime+'; charset=utf-8')
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path in ASSETS:
            name,mime=ASSETS[self.path]
            content=(ROOT/'docs'/name).read_bytes()
            if name=='index.html':
                content=(content.replace(b'<script src="engine.js"></script><script src="samples.js"></script>',b'')
                         .replace(b"connect-src 'none'",b"connect-src 'self'")
                         .replace(b'In-browser demo',b'Local workspace')
                         .replace(b'Files stay in this browser.',b'Files are processed on this computer.'))
            self.send(content,mime)
        elif self.path=='/cases':
            self.send(cases())
        else:
            self.send_error(404)

    def do_POST(self):
        host=f'{ADDRESS[0]}:{ADDRESS[1]}'
        if (self.path!='/compare' or self.headers.get('Host')!=host
                or self.headers.get('Origin')!='http://'+host
                or self.headers.get_content_type()!='application/json'):
            return self.send_error(403)
        try:
            length=int(self.headers.get('Content-Length','0'))
            if not 0 < length <= 8_000_000:
                raise ValueError('Use the CLI for inputs over 8 MB.')
            fields=json.loads(self.rfile.read(length))
            values=[]
            for key in ['a','b','orders']:
                raw=fields[key].strip()
                try:
                    values.append(None if not raw and key=='orders' else json.loads(raw,parse_float=Decimal))
                except json.JSONDecodeError as e:
                    raise ValueError(f'{key.upper()} JSON error at line {e.lineno}, column {e.colno}.') from None
            self.send(compare(*values, target=fields['target'].strip() or None))
        except ValueError as e:
            self.send(dict(error=str(e)),status=400)
        except (KeyError,AttributeError,TypeError,RecursionError):
            self.send(dict(error='Check input structure.'),status=400)


if __name__=='__main__':
    with ThreadingHTTPServer(ADDRESS,Handler) as server:
        print('http://127.0.0.1:8766/',flush=True)
        server.serve_forever()
