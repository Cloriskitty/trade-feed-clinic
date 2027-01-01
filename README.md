# Trade Feed Clinic

Trace an AI trading tool call or reconcile a stock order from saved activity exports. Both demos run in your browser without a brokerage account, API keys or uploads.

| What are you investigating? | Open a demo |
|---|---|
| Did a tool call reach the broker? | [Agent Trade Inspector](https://cloriskitty.github.io/trade-feed-clinic/agent.html) · 6 traces |
| Why do the fills and order status disagree? | [Order reconciliation](https://cloriskitty.github.io/trade-feed-clinic/) · 7 examples · [Try a missing fill](https://cloriskitty.github.io/trade-feed-clinic/#3) |

## Agent Trade Inspector

Try [a numeric price](https://cloriskitty.github.io/trade-feed-clinic/agent.html#2) and then [the same price as text](https://cloriskitty.github.io/trade-feed-clinic/agent.html#3). In the first trace the tool validator stops the request. In the second the broker endpoint returns HTTP 400. The response alone cannot isolate the invalid field.

Select a step to see the evidence available up to that point. **Export findings** saves the diagnosis at the selected step. **Edit trace** lets you change the sample JSON and run the checks again. In [case 06](https://cloriskitty.github.io/trade-feed-clinic/agent.html#6), change the allowed symbol from XYZ to ABC. The permission conflict clears, but the agent still reports a full fill when the order shows only one of four units filled.

### Where the cases came from

All traces are synthetic. Historical reports describe particular setups and versions. These examples do not establish current defects or incident frequency.

| Case | Evidence and reconstruction |
|---|---|
| [01 · Spread](https://cloriskitty.github.io/trade-feed-clinic/agent.html#1) | [MCP #97](https://github.com/alpacahq/alpaca-mcp-server/issues/97) reported an array arriving at validation as a string. The trace leaves the cause open. |
| 02–03 · Limit price | [MCP #129](https://github.com/alpacahq/alpaca-mcp-server/issues/129) described two failures at different layers. Each trace represents one attempt. |
| [04 · Read-only](https://cloriskitty.github.io/trade-feed-clinic/agent.html#4) | [MCP #127](https://github.com/alpacahq/alpaca-mcp-server/issues/127) raised missing tool annotations. The read-only session and cancellation request are hypothetical. |
| [05 · Client block](https://cloriskitty.github.io/trade-feed-clinic/agent.html#5) | An Alpaca Slack discussion raised the possibility of a client stopping a request before MCP dispatch. We invented both the explicit block event and the agent's rejection claim. Missing server logs alone cannot prove a block. |
| 06 · Symbol restriction | [MCP #130](https://github.com/alpacahq/alpaca-mcp-server/issues/130) proposed pre-trade checks. The order, partial fill and agent response are fictional. |

**Input and limits.** Start with the closest example. Map one attempt to a JSON array in capture order, using the [stage fields](docs/inspect.js). Supply explicit observations, including the validator's expected and actual types if validation failed. Use whole units for order snapshots. Keep retries separate. The inspector checks recorded evidence and cannot enforce permissions, parse arbitrary chat logs or place orders. Redact secrets and account data before editing. Review exported findings before sharing them.

Run both demos locally with `python3 -m http.server 8771 --bind 127.0.0.1 --directory docs` and open [the inspector](http://127.0.0.1:8771/agent.html). Run the inspector tests with `node --test test_agent.cjs`.

## Order reconciliation

Compare two activity exports and check an optional order snapshot. Use **Differences only** to find changed rows and **Inspect** to trace the evidence. [Local workspace instructions](COMPARISON.md).

## Can the fills you have explain the cumulative quantity?

Inspect saved Alpaca FILL activity pages locally. No keys, package install, account access or order placement. Python 3.12 standard library.

```sh
python3 fills.py examples/issue170.json
python3 fills.py examples/forum13652.json --json
python3 -m unittest test_fills -v
```

For your own files, run `python3 fills.py page1.json page2.json --order YOUR_ORDER_ID`. Keep account exports outside the repository.

Use one [FILL activity response](https://docs.alpaca.markets/us/docs/account-activities) JSON array per file, in retrieval order, from a single account. Pipe one array via `-`. Keep IDs consistent if anonymizing. Each row needs activity_type, type, order_id, id, qty, cum_qty and leaves_qty. Use plain decimal strings. Reports contain quantities and page/row references only. Treat quantities as potentially sensitive too.

**Reading a report.** P2R3 means page 2, third record in original response order. Each fill covers (cum_qty − qty, cum_qty]. Compare intervals up to the highest observed cumulative quantity. A continuous chain does not prove final order status, execution chronology or that every later page was retrieved. For pagination keep the original last activity ID, not the last line of the report.

| Input | Expected observation |
|---|---|
| [Issue 170](https://github.com/alpacahq/Alpaca-API/issues/170) | All six executions explain 1,000 shares even though the last returned row shows 50 cumulative. |
| [Forum pagination example](https://forum.alpaca.markets/t/not-able-to-get-more-than-100-historical-orders-using-activities-endpoint/13652) | Two rows explain 5.534308929 of 42.534308929. Check earlier pages for the first 37. |

Examples preserve public quantities, timestamps and original row order with synthetic identifiers and reduced fields. Each file is independent. Do not combine them. The separate example below uses simulated streams.

**Limits.** Fixed-size stock orders only. Exclude corrected, busted, replaced or multi-leg orders before use. The data may not reveal these conditions. Repeated identical records with the same activity ID count once. Conflicting records, overlaps or unverifiable IDs block totals. No comparison to open orders, positions, or streaming events. Exit codes are 0 for covered through the observed quantity, 1 for gaps, conflicts or insufficient evidence, and 2 for input errors. Default output is Markdown. Use `--json` for scripts.

## WebSocket workshop

> I placed a limit order for 10 shares at $100. I saw 10 shares trade at that price, but my app still shows 4 filled. Is the API broken?

### Where are my other six shares?

Replay a trading support ticket and compare stream messages with an order lookup. Try the same ticket with five different lookup outcomes.

### Run locally

Use Python 3.12. No API keys, live data or order placement.

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python clinic.py
```

### How it works

This independent, AI-assisted exercise replays synthetic events over a loopback WebSocket, then simulates an abrupt disconnect. Each lookup uses the real alpaca-py SDK against a local read-only mock endpoint. A001 and B002 abbreviate the two order IDs ending in 1 and 2. Times are synthetic UTC. Messages are simplified and do not implement the Alpaca wire protocol.

The case assumes one 10-share order, increasing cumulative fills, no replacements or trade corrections and only partial or filled snapshots. Other statuses require separate handling. This example makes a single lookup and does not resubscribe. It is not a production trading client.

### Terminal and tests

```sh
python clinic.py
python clinic.py --second 7
python clinic.py --scenario conflict
python -m unittest -v
```

Scenario choices are filled, partial, conflict, invalid and timeout. Tests bind ephemeral loopback ports.

<details>
<summary>Facilitator notes and solution</summary>

| What arrives | Display | Why |
|---|---:|---|
| Public trade for 10 | 0/10 | No account attribution |
| Another order for 10 | 0/10 | Same symbol, different ID |
| Matching order reports 4 | 4/10 | Cumulative quantity |
| Replay of 4, late update of 2 | 4/10 | Neither advances this order |
| Stream closes, GET returns filled | 10/10 | The last six shares were missing from the local view |

## Walk through the fix

1. Identify the source. [Stock trades](https://alpaca.markets/sdks/python/api_reference/data/stock/live.html) describe the market. [Trading updates](https://docs.alpaca.markets/us/docs/websocket-streaming) describe account activity.
2. Read the order's cumulative filled quantity. Adding each snapshot would double count a replay. Try `python clinic.py --second 7`. Predict the gap, then run the demo again. It should be 3.
3. After a gap, use [get_order_by_id](https://alpaca.markets/sdks/python/api_reference/trading/orders.html) to compare status and filled quantity. A snapshot can resolve the quantity here without recovering the timing of each execution.
4. Still inconsistent? Capture the UTC interval, paper or live environment, SDK version, event types, sanitized quantities and reconnect times. Share identifiers only through private support. Never post account data or API keys.

The exercise follows one fixed order with increasing fills. A production client must also handle corrections, replacements, reconnects and stale snapshots. This replay deliberately ends at the first disconnect.

## Community workshop

Ask participants which row first proves an execution, then ask them to reproduce a stale display. Track correct diagnoses before and after the exercise and group unresolved questions by feed selection, order matching or reconnect handling. Use the most common failure to choose the next documentation example.

</details>
