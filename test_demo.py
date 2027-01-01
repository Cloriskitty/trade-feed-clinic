import json
import shutil
import subprocess
import unittest

from build_samples import ROOT, cases, script
from compare import compare


class Demo(unittest.TestCase):
    def test_inputs_current(self):
        self.assertEqual(script(), (ROOT/'docs/samples.js').read_text())

    @unittest.skipUnless(shutil.which('node'), 'Requires Node.js')
    def test_browser_matches_python(self):
        samples = cases()
        expected = [compare(c['a'],c['b'],c['orders']) for c in samples]
        actual = subprocess.check_output(['node','-e',"""
          const run = require('./docs/engine.js');
          const data=JSON.parse(require('fs').readFileSync(0,'utf8'));
          console.log(JSON.stringify(data.map(c=>run({
            a:JSON.stringify(c.a),b:JSON.stringify(c.b),orders:JSON.stringify(c.orders),target:''
          }))));
        """], input=json.dumps(samples),text=True,cwd=ROOT)
        self.assertEqual(expected,json.loads(actual))
