import asyncio
import unittest
from decimal import Decimal

from clinic import ORDER, apply, capture, events, lookup, reconcile, run


class Ticket(unittest.TestCase):
    def test_market(self):
        self.assertEqual(apply(0, list(events())[0])[0], 0)

    def test_other_order(self):
        self.assertEqual(apply(0, list(events())[1])[0], 0)

    def test_cumulative(self):
        outcomes = [apply(4, event) for event in list(events())[3:]]
        self.assertEqual([o[0] for o in outcomes], [4, 4])
        self.assertNotEqual(outcomes[0][1], outcomes[1][1])

    def test_bad_quantity(self):
        for value in ("11", "-1", "NaN", "Infinity", "bad", None):
            with self.subTest(value=value), self.assertRaises(ValueError):
                apply(4, dict(channel="account", order_id=ORDER, filled_qty=value))

    def test_snapshot_validation(self):
        valid = dict(id=ORDER, qty="10", symbol="DEMO", filled_qty="10", status="filled")
        for patch in (dict(id="other"), dict(symbol="OTHER"), dict(qty="12"),
                      dict(filled_qty="4"), dict(status="partially_filled"),
                      dict(filled_qty=None), dict(filled_qty="NaN")):
            with self.subTest(patch=patch):
                self.assertEqual(reconcile(4, valid | patch)["state"], "invalid")

    def test_stream_endings(self):
        for abrupt in (False, True):
            feed = asyncio.run(capture(abrupt))
            self.assertEqual(feed["interrupted"], abrupt)
            self.assertEqual([row["confirmed"] for row in feed["rows"]], [0, 0, 4, 4, 4])

    def test_reconciliation(self):
        result = asyncio.run(run())
        self.assertEqual(result["last"], 4)
        self.assertEqual(Decimal(result["snapshot"]["filled_qty"]), 10)
        self.assertEqual(result["state"], "filled")

    def test_alternate_replay(self):
        self.assertEqual(asyncio.run(capture(second=7))["confirmed"], 7)

    def test_lookup_outcomes(self):
        for scenario, state in [("partial", "partially_filled"), ("conflict", "conflict"),
                                ("invalid", "invalid"), ("timeout", "unverified")]:
            with self.subTest(scenario=scenario):
                result = lookup(4, scenario)
                self.assertEqual(result["last"], 4)
                self.assertEqual(result["state"], state)
