import json
import unittest
from copy import deepcopy
from itertools import permutations
from compare import compare, render
from workbench import cases


class Comparison(unittest.TestCase):
    def setUp(self):
        self.all = cases()
        self.a, self.b, self.o = (deepcopy(self.all[1][k]) for k in ('a','b','orders'))

    def result(self, i):
        c = self.all[i]
        return compare(c['a'], c['b'], c['orders'])

    def test_synthetic_stuck_new(self):
        report = self.result(0)
        self.assertEqual(report['order']['state'], 'discrepancy')
        self.assertEqual(report['order']['delta'], '-100')
        self.assertEqual(report['b']['state'], 'covered')

    def test_later_appearance(self):
        report = self.result(1)
        self.assertEqual(report['counts'],dict(added=1,same=1,absent=0,changed=0))
        self.assertEqual(report['order']['state'],'consistent')
        self.assertIn('cannot establish',report['finality'])

    def test_missing_interval(self):
        report = self.result(2)
        self.assertEqual(report['order']['state'], 'consistent')
        self.assertEqual(report['b']['uncovered'],'50')
        self.assertEqual(report['counts']['absent'],1)
        self.assertEqual(report['b']['gaps'][0]['start'],'869')

    def test_replay(self):
        report = self.result(3)
        self.assertEqual(report['counts']['same'],6)
        self.assertEqual(report['b']['duplicates'],[['P1R6','P1R7']])

    def test_public_permutations(self):
        page = self.all[3]['a']['pages'][0]
        for order in permutations(page):
            result = compare(page,list(order))
            self.assertEqual(result['counts']['same'],6)
            self.assertEqual(result['b']['documented'],'1000')

    def test_repeated_page_is_incomplete(self):
        result = self.result(4)
        self.assertEqual(result['b']['uncovered'],'37')
        self.assertEqual(result['b']['documented'],'5.534308929')
        self.assertEqual(result['counts']['same'],2)

    def test_pending(self):
        for i in (5,6):
            self.assertEqual(self.result(i)['order']['state'],'pending')

    def test_changed_id(self):
        self.b['pages'][0][0]['price']='31.6'
        r=compare(self.a,self.b,self.o)
        self.assertEqual(r['counts']['changed'],1)
        self.assertEqual(r['order']['state'],'review')

    def test_bad_activity(self):
        self.b['pages'][0][0].pop('id')
        r=compare(self.a,self.b,self.o)
        self.assertIsNone(r['counts'])
        self.assertEqual(r['order']['state'],'unverified')

    def test_mixed_orders(self):
        self.a['pages'][0].append(dict(self.a['pages'][0][0],order_id='other'))
        with self.assertRaises(ValueError):
            compare(self.a,self.b,self.o)
        r=compare(self.a,self.b,[self.o['order']],target='example')
        self.assertEqual(r['a']['excluded'],1)
        self.assertEqual(r['order']['state'],'unverified')

    def test_wrong_context(self):
        for edit in [dict(account='other'),dict(environment='live'),dict(captured_at='yesterday')]:
            with self.assertRaises(ValueError):
                compare(self.a, self.b | edit,self.o)
        with self.assertRaises(ValueError):
            compare(self.b,self.a,self.o)
        with self.assertRaises(ValueError):
            compare(self.a,self.b,dict(self.o['order'],id='other'))

    def test_range(self):
        r=compare(self.a,self.b | dict(query={'after':'today'}),self.o)
        self.assertIn('filters differ',render(r))

    def test_stale(self):
        self.o['captured_at']=self.a['captured_at']
        self.assertEqual(compare(self.a,self.b,self.o)['order']['state'],'unverified')

    def test_empty_and_missing_input(self):
        self.assertEqual(compare([],[],target='x')['order']['state'],'not supplied')
        self.assertEqual(compare(self.a,[],self.o)['order']['state'],'unverified')

    def test_privacy(self):
        self.a['pages'][0][0]['headers']='do-not-print'
        result=compare(self.a,self.b,self.o)
        for text in [render(result),json.dumps(result)]:
            for token in ('example','do-not-print','demo'):
                self.assertNotIn(token,text)

    def test_partial_cancel(self):
        order=deepcopy(self.o)
        order['order'].update(status='canceled',filled_qty='95')
        r=compare(self.a, self.b | dict(pages=self.a['pages']),order)
        self.assertEqual(r['order']['state'],'consistent')
