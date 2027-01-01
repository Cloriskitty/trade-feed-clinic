# Snapshot comparison and order reconciliation

[Try the browser demo](https://cloriskitty.github.io/trade-feed-clinic/) without installing anything. The static site processes files in your browser. Use decimal strings for fractional quantities and ISO timestamps with timezone and up to six fractional digits. Use the Python CLI for large files.

For the local Python version, run `python3 workbench.py` with Python 3.12, then visit [the local workbench](http://127.0.0.1:8766/). On macOS, double-click **Open Clinic.command**. No credentials or extra packages required.

- Pick a library case. **Import / edit JSON** opens editable copies. Replace A and B with saved JSON arrays and optionally supply one order object or a list of orders. Provide an exact order ID for mixed exports. Use **Clear inputs** first when replacing a sample so its order is not carried over.
- **Inspect** displays selected fields in the original page and row. P2R3 is row 3 on page 2. A change can include fields outside the preview. **Export report** saves derived JSON without raw IDs. Times and quantities can still be sensitive.
- Capture A and B independently from the same account, environment and order. Use the same aliases across exports. Plain arrays have unknown query scope and capture time. For full evidence use these wrappers, one JSON file per input.

```json
{
  "captured_at":"2026-12-09T20:05:00Z",
  "environment":"paper",
  "account":"demo",
  "query":{"scope":"all"},
  "pages_complete":true,
  "pages":[[{"activity_type":"FILL","type":"fill","id":"e1","order_id":"example","qty":"10","cum_qty":"10","leaves_qty":"0"}]]
}
```

```json
{
  "captured_at":"2026-12-09T20:05:00Z",
  "environment":"paper",
  "account":"demo",
  "order":{"id":"example","qty":"10","filled_qty":"10","status":"filled"}
}
```

Use actual retrieval times with timezone, not the last order update. Supply stable query filters without pagination cursors. Never include headers or credentials. The viewer sends inputs to loopback only, holds them in memory and does not write uploads to disk. Use CLI for large exports (viewer limit 8 MB).

```sh
python3 compare.py before.json after.json --orders orders.json --order example
python3 compare.py before.json after.json --orders orders.json --json
python3 -m unittest test_compare -v
```

**Interpretation.** Compare activity IDs first, independently of response order. Within each capture, identical replays count once. Across captures, a different payload under one ID requires review. New or absent rows describe the exports only. Neither confirms a late publication or a deletion. Incomplete inputs can still have matching totals. Order comparison uses B's highest cumulative value, not its sum of visible fills. Two agreeing totals only earn a consistency label when capture times, account aliases and environments match. Discrepancies describe observations, never establish broker fault. Finality cannot be certified. Restrict to fixed-size stock orders without corrections, busts, replacements or complex legs. Pending statuses do not confirm completion.

**Evidence.** Cases 03–04 reuse the six published quantities from [issue 170](https://github.com/alpacahq/Alpaca-API/issues/170), with synthetic deletions, reordering and replays. Case 05 repeats the two records from the [pagination example](https://forum.alpaca.markets/t/not-able-to-get-more-than-100-historical-orders-using-activities-endpoint/13652). All order snapshots and capture metadata are simulated. Other cases are fictional reproductions of reported symptoms. No original paired account exports were available.
