import asyncio
import unittest
from clinic import apply, ORDER, run


class Ticket(unittest.TestCase):
    def test_market(self):
        self.assertEqual(apply(0, ("market", None, "10"))[0], 0)

    def test_other_order(self):
        self.assertEqual(apply(0, ("account", "other", "10"))[0], 0)

    def test_cumulative(self):
        for qty in ("4", "2"):
            self.assertEqual(apply(4, ("account", ORDER, qty))[0], 4)

    def test_bad_quantity(self):
        with self.assertRaises(ValueError):
            apply(4, ("account", ORDER, "11"))

    def test_reconciliation(self):
        self.assertEqual(asyncio.run(run()), (4, 10))
