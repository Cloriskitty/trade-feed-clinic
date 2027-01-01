# Trade Feed Clinic

Trace an AI trading tool call or reconcile a stock order from saved activity exports. Both demos run in your browser without a brokerage account, API keys or uploads.

| What are you investigating? | Open a demo |
|---|---|
| Did a tool call reach the broker? | [Agent Trade Inspector](https://cloriskitty.github.io/trade-feed-clinic/agent.html) · Import a log or try 7 samples |
| Why do the fills and order status disagree? | [Order reconciliation](https://cloriskitty.github.io/trade-feed-clinic/) · 7 examples · [Try a missing fill](https://cloriskitty.github.io/trade-feed-clinic/#3) |

## Agent Trade Inspector

Drop a session file into the [inspector](https://cloriskitty.github.io/trade-feed-clinic/agent.html). No manual JSON conversion required for supported sessions. Or open the [timeout and retry example](https://cloriskitty.github.io/trade-feed-clinic/agent.html#0), click **View linked call** and compare the two submissions. The shared identifier links two attempts. It cannot prove that both executed.

1. Choose one session. **Where are my logs?** shows common locations. **Sample JSONL** downloads the selected synthetic input for a round trip through the same parser.
2. Filter by tool, symbol or outcome, or select **Needs review**. Select a call to see the request and result with source line numbers or JSON array positions. Timestamps are shown in UTC when available.
3. Check the pairing summary for missing IDs or malformed lines. It includes unrelated tools. **Export finding** saves only the selected projection. Review any symbols, prices, quantities and timestamps before sharing.

| Input | Recognized records |
|---|---|
| Claude Code · `~/.claude/projects/` | Session JSONL with `message.content` tool_use and tool_result blocks linked by tool_use_id |
| Codex · `~/.codex/sessions/` | Session JSONL with response_item function_call or custom_tool_call and corresponding outputs linked by call_id |
| Alpaca MCP | Recorded [JSON-RPC tools/call](https://modelcontextprotocol.io/specification/2026-07-28/server/tools) exchanges from one connection, linked by request ID. Supports structuredContent, single text blocks with JSON and [Alpaca's data envelope](https://github.com/alpacahq/alpaca-mcp-server/blob/9daa38cc41d2327467b8dd83cceb06b457074cbc/src/alpaca_mcp_server/security.py#L64-L76). |

**Scope.** Use one JSONL file up to 512 MiB with records up to 8 MiB, or a JSON array under 8 MiB. The [parser](docs/session.js) recognizes a subset of direct Alpaca tools. Claude Code and Codex require an Alpaca namespace. Bare supported names in RPC captures are assumed to be Alpaca candidates. CLI scripts, nested code execution, aliases, plain stderr, truncated output and version-specific wrappers can hide evidence. Multiple calls with reused IDs remain ambiguous. Unmatched responses are counted across the session, never assigned by proximity.

**Privacy.** A browser worker parses the file locally. The inspector has no upload endpoint, broker connection or session storage. Only allowlisted fields enter the view. Raw message text, server error bodies and order IDs stay out of the report. Clear the session before leaving a shared computer. Never commit original transcripts.

### Sample investigations

All trading examples are synthetic. Historical reports describe particular setups and versions. Local session structure tests did not include verified live Alpaca orders.

| Replay | Evidence and limits |
|---|---|
| [Timeout and retry](https://cloriskitty.github.io/trade-feed-clinic/agent.html#0) | Based on the [MCP timeout response](https://github.com/alpacahq/alpaca-mcp-server/blob/9daa38cc41d2327467b8dd83cceb06b457074cbc/src/alpaca_mcp_server/overrides.py#L24-L52). The second attempt and subsequent lookup are invented. |
| [Spread](https://cloriskitty.github.io/trade-feed-clinic/agent.html#1) | [MCP #97](https://github.com/alpacahq/alpaca-mcp-server/issues/97) reported a validation failure involving array serialization. |
| [Numeric limit](https://cloriskitty.github.io/trade-feed-clinic/agent.html#2) and [text limit](https://cloriskitty.github.io/trade-feed-clinic/agent.html#3) | [MCP #129](https://github.com/alpacahq/alpaca-mcp-server/issues/129) described validation and HTTP failures. HTTP 400 alone cannot establish the faulty field. |
| [Cancellation](https://cloriskitty.github.io/trade-feed-clinic/agent.html#4) | No result is present. A missing response cannot establish permission or execution. |
| [Permission signal](https://cloriskitty.github.io/trade-feed-clinic/agent.html#5) | Inspired by an Alpaca Slack discussion. The tool error is fictional. Verify any client block in the decision log. |
| [Partial fill](https://cloriskitty.github.io/trade-feed-clinic/agent.html#6) | A later lookup returns four of ten shares filled. Follow the linked call to the submission. |

For explicit approval rules and agent claims, the [single-attempt editor](https://cloriskitty.github.io/trade-feed-clinic/trace.html) retains six normalized examples including the [annotation](https://github.com/alpacahq/alpaca-mcp-server/issues/127) and [policy](https://github.com/alpacahq/alpaca-mcp-server/issues/130) scenarios. The session importer cannot infer those rules from chat.

Run locally with `python3 -m http.server 8771 --bind 127.0.0.1 --directory docs` and open [the inspector](http://127.0.0.1:8771/agent.html). Run tests with `node --test test_agent.cjs test_session.cjs`.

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
