"""Generate the GBK title include without depending on a checkout path."""
import argparse
import json
from pathlib import Path

base = Path(__file__).resolve().parent
parser = argparse.ArgumentParser()
parser.add_argument('--output', type=Path, default=base / 'menu.inc')
args = parser.parse_args()

menu = json.loads((base / 'menu.json').read_text(encoding='utf8'))
assert len({row[0] for row in menu}) == len(menu) == len({row[1] for row in menu})
lines = []
for ident, key, name, _icon, slot, requires in menu:
    raw = name.encode('gbk')
    assert 0 < ident < 256 and len(raw) <= 16 and -1 <= slot <= 11
    lines.append('    {%d,%d,%d,{%s,0}}, /* %s */' %
                 (ident, requires, slot, ','.join(map(str, raw)), key))
args.output.write_text('\n'.join(lines) + '\n', encoding='ascii', newline='\n')
