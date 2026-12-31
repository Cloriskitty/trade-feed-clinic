import itertools
import json
import subprocess
import sys
import unittest
from pathlib import Path

from fills import audit, load_page, markdown

ROOT = Path(__file__).parent
A = load_page((ROOT/'examples/issue170.json').read_text())
B = load_page((ROOT/'examples/forum13652.json').read_text())


class Coverage(unittest.TestCase):
    def test_all_response_orders(self):
        for order in itertools.permutations(A):
            report = audit([order])
            self.assertEqual((report['state'], report['documented']), ('covered','1000'))

    def test_missing_middle(self):
        report = audit([A[:3], A[4:]])
        self.assertEqual(report['gaps'], [dict(start='869',end='919',after='P1R1',before='P1R2')])
        self.assertEqual(report['uncovered'], '50')

    def test_page_boundary(self):
        report = audit([B])
        self.assertEqual(report['documented'], '5.534308929')
        self.assertEqual(report['uncovered'], '37')
        earlier = dict(B[0], id='earlier', qty='37', cum_qty='37', leaves_qty='5.534308929')
        report = audit([B,[B[1],earlier]])
        self.assertEqual(report['duplicates'], [['P1R2','P2R1']])
        self.assertEqual(report['state'], 'covered')
        self.assertEqual(report['documented'], '42.534308929')

    def test_missing_identity(self):
        self.assertEqual(audit([[dict(A[0],id=None)]])['state'], 'insufficient')

    def test_partial(self):
        report = audit([[A[-1]]])
        self.assertEqual(report['state'],'covered')
        self.assertIn('unknown',markdown(report))

    def test_conflict(self):
        for edit in [dict(qty='99'),dict(id='another'),dict(cum_qty='123'),dict(type='trade_bust'),
                     dict(qty='NaN'), dict(qty='-1'),dict(qty='0')]:
            with self.subTest(edit=edit):
                result = audit([A,[A[0] | edit]])
                self.assertEqual(result['state'],'conflict')
                self.assertNotIn('documented',result)

    def test_size_change(self):
        self.assertEqual(audit([[dict(A[0],leaves_qty='1'),A[1]]])['state'],'conflict')

    def test_mixed_pages(self):
        mixed = [dict(A[0],order_id='other')] + A
        with self.assertRaises(ValueError):
            audit([mixed])
        self.assertEqual(audit([mixed],'example')['excluded'],1)
        self.assertEqual(audit([mixed],'absent')['state'],'insufficient')
        self.assertEqual(audit([[]])['state'],'insufficient')

    def test_privacy(self):
        result = audit([[dict(A[0],id='private',account_id='secret',headers='credential')]])
        for value in ('private','secret','credential','example'):
            self.assertNotIn(value, json.dumps(result)+markdown(result))

    def test_cli(self):
        for payload,code in [(json.dumps(A),0),(json.dumps(B),1),('invalid',2)]:
            run = subprocess.run([sys.executable,str(ROOT/'fills.py'),'-','--json'],
                                 input=payload,text=True,capture_output=True)
            self.assertEqual(run.returncode,code)
            if code != 2:
                self.assertIn('state',json.loads(run.stdout))
