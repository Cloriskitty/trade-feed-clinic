"""Regenerate the offline demo inputs after changing the case library."""
import json
from workbench import ROOT, cases


def script():
    return 'const demoCases = ' + json.dumps(cases(), indent=2) + ';\n'


if __name__ == '__main__':
    (ROOT/'docs/samples.js').write_text(script(),encoding='utf-8')
