"""A synthetic support ticket, reproduced entirely on localhost."""
import asyncio
import json
from decimal import Decimal
from http.server import BaseHTTPRequestHandler, HTTPServer
from threading import Thread

from alpaca.trading.client import TradingClient
from websockets.asyncio.client import connect
from websockets.asyncio.server import serve

ORDER = "00000000-0000-4000-8000-000000000001"
HOST = "127.0.0.1"
START = "2026-01-05T15:00:00Z"
EVENTS = [
    ("market", None, "10"),
    ("account", "other", "10"),
    ("account", ORDER, "4"),
    ("account", ORDER, "4"),
    ("account", ORDER, "2"),
]


def apply(current, event):
    channel, order_id, quantity = event
    if channel != "account":
        return current, "public print"
    if order_id != ORDER:
        return current, "different order"
    cumulative = Decimal(quantity)
    if not 0 <= cumulative <= 10:
        raise ValueError("invalid cumulative quantity")
    if cumulative <= current:
        return current, "duplicate or stale"
    return cumulative, "fill confirmed"


async def replay(socket):
    for event in EVENTS:
        await socket.send(json.dumps(event))
    # Simulate a disconnect before the last execution.


class Snapshot(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path != "/v2/orders/" + ORDER:
            return self.send_error(404)
        data = dict(id=ORDER, client_order_id="demo", created_at=START,
                    submitted_at=START, updated_at="2026-01-05T15:00:08Z",
                    symbol="DEMO", qty="10", filled_qty="10", side="buy",
                    order_class="simple", time_in_force="day", status="filled",
                    extended_hours=False, type="limit", limit_price="100")
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps(data).encode())

    def log_message(self, *args):
        pass


async def run():
    filled = Decimal(0)
    async with serve(replay, HOST, 0) as server:
        port = server.sockets[0].getsockname()[1]
        async with connect(f"ws://{HOST}:{port}", proxy=None) as stream:
            async for message in stream:
                filled, reason = apply(filled, json.loads(message))
                print(f"{filled}/10  {reason}")
    with HTTPServer((HOST, 0), Snapshot) as http:
        worker = Thread(target=http.serve_forever, daemon=True)
        worker.start()
        try:
            client = TradingClient("demo", "demo", paper=True,
                                   url_override=f"http://{HOST}:{http.server_port}")
            order = client.get_order_by_id(ORDER)
            if str(order.id) != ORDER:
                raise ValueError("unexpected order")
            final = Decimal(order.filled_qty)
            print(f"{final}/10  REST snapshot ({order.status.value}), gap = {final-filled}")
            return filled, final
        finally:
            http.shutdown()
            worker.join()


if __name__ == "__main__":
    asyncio.run(run())
