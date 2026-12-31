"""One synthetic order, a local event stream and a read-only SDK lookup."""
import argparse
import asyncio
import json
import time
from decimal import Decimal, InvalidOperation
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

from alpaca.trading.client import TradingClient
from requests.exceptions import Timeout
from websockets.asyncio.client import connect
from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosedError

ORDER = "00000000-0000-4000-8000-000000000001"
OTHER = "00000000-0000-4000-8000-000000000002"
HOST = "127.0.0.1"
START = "2026-01-05T15:00:00Z"
PATH = "/v2/orders/" + ORDER
CASES = {"filled": "10", "partial": "7", "conflict": "2", "invalid": "11", "timeout": None}


def events(second=4):
    for i, (oid, qty) in enumerate([(None, 10), (OTHER, 10), (ORDER, 4),
                                     (ORDER, second), (ORDER, 2)], 1):
        event = dict(received_at=f"2026-01-05T15:00:0{i}Z", symbol="DEMO", price="100.00")
        if oid:
            event.update(channel="account", order_id=oid, filled_qty=str(qty))
        else:
            event.update(channel="market", size=str(qty))
        yield event


def quantity(value):
    try:
        number = Decimal(str(value))
    except InvalidOperation as exc:
        raise ValueError("invalid quantity") from exc
    if not number.is_finite() or not 0 <= number <= 10:
        raise ValueError("quantity outside order bounds")
    return number


def apply(current, event):
    if event["channel"] == "market":
        return current, "Market volume cannot identify the buyer."
    if event["channel"] != "account":
        raise ValueError("unknown channel")
    if event["order_id"] != ORDER:
        return current, "This update belongs to B002, a different order."
    new = quantity(event["filled_qty"])
    if new == current:
        return current, "Repeated cumulative total. Do not add it again."
    if new < current:
        return current, "Lower total. Keep the last confirmation and verify."
    return new, "A001 reports a cumulative fill for this order."


async def capture(abrupt=True, second=4):
    async def replay(ws):
        for event in events(second):
            await ws.send(json.dumps(event))
        if abrupt:
            ws.transport.abort()

    rows = []
    current = Decimal(0)
    interrupted = False
    async with serve(replay, HOST, 0) as server:
        port = server.sockets[0].getsockname()[1]
        async with connect(f"ws://{HOST}:{port}", proxy=None) as stream:
            try:
                async for frame in stream:
                    event = json.loads(frame)
                    current, reason = apply(current, event)
                    rows.append(dict(event=event, reason=reason, confirmed=int(current)))
            except ConnectionClosedError:
                interrupted = True
    return dict(rows=rows, interrupted=interrupted, confirmed=int(current), path=PATH)


class Snapshot(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path != PATH:
            return self.send_error(404)
        fill = CASES[self.server.scenario]
        if fill is None:
            time.sleep(1)
            return
        data = dict(id=ORDER, client_order_id="A001", created_at=START,
                    submitted_at=START, updated_at="2026-01-05T15:00:08Z",
                    symbol="DEMO", qty="10", filled_qty=fill, side="buy",
                    order_class="simple", time_in_force="day",
                    status="filled" if fill == "10" else "partially_filled",
                    extended_hours=False, type="limit", limit_price="100")
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps(data).encode())

    def log_message(self, *args):
        pass


def reconcile(last, data):
    def result(state, note):
        return dict(state=state, note=note, snapshot=data, last=last)
    if data is None:
        return result("unverified", f"The lookup timed out. Last confirmed: {last}/10. Retry before reporting a final count.")
    try:
        if data["id"] != ORDER or data["symbol"] != "DEMO" or quantity(data["qty"]) != 10:
            raise ValueError
        final = quantity(data["filled_qty"])
        if data["status"] != ("filled" if final == 10 else "partially_filled") or not final:
            raise ValueError
    except (ValueError, KeyError):
        return result("invalid", f"Order details, quantity or status failed validation. Keep {last}/10 as the last observation and investigate.")
    if final < last:
        return result("conflict", f"The lookup says {final}/10, below the last confirmation of {last}/10. Verify freshness and possible corrections before replying.")
    return result(data["status"], f"Order A001 shows {final}/10 at lookup, {final-last} more than the stream confirmed. The snapshot cannot tell us when those shares traded.")


def lookup(last, scenario):
    with ThreadingHTTPServer((HOST, 0), Snapshot) as http:
        http.scenario = scenario
        worker = Thread(target=http.serve_forever, args=(0.03,), daemon=True)
        worker.start()
        try:
            client = TradingClient("demo", "demo", paper=True,
                                   url_override=f"http://{HOST}:{http.server_port}")
            # Pinned SDK has no per-call timeout on get_order_by_id.
            with client._session as session:
                session.trust_env = False
                request = session.request
                session.request = lambda *a, **kw: request(*a, timeout=0.6, **kw)
                try:
                    order = client.get_order_by_id(ORDER)
                except Timeout:
                    return reconcile(last, None)
                return reconcile(last, order.model_dump(mode="json", exclude_none=True))
        finally:
            http.shutdown()
            worker.join()


async def run(scenario="filled", second=4):
    feed = await capture(second=second)
    for row in feed["rows"]:
        event = row["event"]
        count = event.get("size", event.get("filled_qty"))
        print(event["received_at"], event["channel"], count, "→", row["reason"])
    print("Stream interrupted" if feed["interrupted"] else "Stream ended", "→ GET", PATH)
    result = await asyncio.to_thread(lookup, feed["confirmed"], scenario)
    print(result["state"], result["note"])
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--scenario", choices=CASES, default="filled")
    parser.add_argument("--second", choices=[4, 7], type=int, default=4)
    args = parser.parse_args()
    asyncio.run(run(args.scenario, args.second))
