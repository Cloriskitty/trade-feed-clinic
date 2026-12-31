# Trade Feed Clinic

> My app shows a trade for 10 shares at my limit price. Why does my order still show 4 filled?

A public trade tells you someone traded. To find your own execution, match the account update to your order ID. If the stream dropped, fetch the order before drawing conclusions from the last number on screen.

## Reproduce the ticket

Python 3.12 · no keys · no order placement. This independent, AI-assisted teaching demo uses synthetic events, a local WebSocket and the real alpaca-py SDK against a read-only mock HTTP endpoint. The event tuples are simplified for instruction and do not implement the Alpaca wire protocol.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python clinic.py
python -m unittest -v
```

| What arrives | Display | Why |
|---|---:|---|
| Public trade for 10 | 0/10 | No account attribution |
| Another order for 10 | 0/10 | Same symbol, different ID |
| Matching order reports 4 | 4/10 | Cumulative quantity |
| Replay of 4, late update of 2 | 4/10 | Neither advances this order |
| Stream closes, GET returns filled | 10/10 | The last six shares were missing from the local view |

## Walk through the fix

1. Identify the source. [Stock trades](https://alpaca.markets/sdks/python/api_reference/data/stock/live.html) describe the market. [Trading updates](https://docs.alpaca.markets/us/docs/websocket-streaming) describe account activity.
2. Read the order's cumulative filled quantity. Adding each snapshot would double count a replay. In clinic.py change the second 4 to 7. Predict the gap, then run the demo again. It should be 3.
3. After a gap, use [get_order_by_id](https://alpaca.markets/sdks/python/api_reference/trading/orders.html) to compare status and filled quantity. A snapshot can resolve the quantity here without recovering the timing of each execution.
4. Still inconsistent? Capture the UTC interval, paper or live environment, SDK version, event types, sanitized quantities and reconnect times. Share identifiers only through private support. Never post account data or API keys.

The exercise follows one fixed order with increasing fills. A production client must also handle corrections, replacements, reconnects and stale snapshots. This replay deliberately ends at the first disconnect.

## Community workshop

Ask participants which row first proves an execution, then ask them to reproduce a stale display. Track correct diagnoses before and after the exercise and group unresolved questions by feed selection, order matching or reconnect handling. Use the most common failure to choose the next documentation example.
