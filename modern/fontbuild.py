"""Render a private two-bit glyph subset for Modern 03, using local fonts. No radio IO."""
from pathlib import Path
from PIL import ImageFont,ImageDraw,Image
import re,json,struct
m=Path(__file__).resolve().parent
import argparse,hashlib
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument("font", help="Local Simplified Chinese font")
parser.add_argument("--extra", type=Path, help="UTF-8 file with additional GBK characters")
parser.add_argument("--output", type=Path, default=m.parent/".local/fonts")
args=parser.parse_args()
args.output.mkdir(parents=True,exist_ok=True)
raw=(m.parent/'firmware/D878UVII_V4.00_20250725.CDD').read_bytes()
if hashlib.sha256(raw).hexdigest()!='8f840cfcfc1bb9acab65429ced211481eeb80079725ec46cf225afce071afeeb':
 raise ValueError("Expected original D878UVII V4.00")
def table(p,n):
 for a in struct.unpack_from('<%dI'%n,raw,p-0x8004000):
  yield raw[a-0x8004000:a-0x8004000+32].split(b'\0')[0].decode('gbk')
chars=set()
def add(t):
 chars.update(c for c in t if ord(c)>127)
add('主菜单确定返回区域分区选择区域添加区域北京热点中继频道信道待机扫描接收无信号本地模拟数字上下切换频率静音忙闲')
for x in json.loads((m.parent/'simulator/firmware/menu.json').read_text('utf-8')):add(x[2])
for a in [0x80a23c8,0x80a2438]:
 for s in table(a,12):add(s)
for x,n in re.findall(r'\{\{0x\w+,(0x\w+)\},\d+,(\d+)\}',(m/'src/menu03.h').read_text(encoding='utf8')):
 for s in table(int(x,16),int(n)):add(s)
print('menu + labels',len(chars))
# Only unordered codepoints enter the glyph index. No strings, IDs, frequencies or records.
if args.extra:add(args.extra.read_text(encoding='utf-8-sig'))
font=ImageFont.truetype(args.font,56)
def draw(c):
 im=Image.new('L',(72,80));d=ImageDraw.Draw(im)
 d.text((36,40),c,font=font,anchor='mm',fill=255)
 # common optical centre, retain vertical offsets of punctuation and stroke alignment
 t=im.crop((8,14,64,70)).resize((14,14),Image.Resampling.LANCZOS)
 bits=[min(3,round((t.getpixel((x,y))/255)**.83*3)) for x in range(14) for y in range(14)]
 return [sum(bits[i+j]<<(2*j)for j in range(4))for i in range(0,len(bits),4)]
codes=sorted((int.from_bytes(c.encode('gbk'),'big'),c)for c in chars)
with (args.output/'cjk.h').open('w') as f:
 print('/* Local font. 14x14, column major, 2 bpp. */',file=f)
 print('static const uint16_t codepoints[]={'+','.join(hex(i) for i,c in codes)+'};',file=f)
 print('static const uint8_t masks[][49]={',file=f)
 for i,c in codes:print('{'+','.join(map(str,draw(c)))+'},',file=f)
 print('};',file=f)
print('total',len(codes),'glyphs',len(codes)*51,'bytes')
