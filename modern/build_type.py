"""Rasterize the local typeface into RGB565 antialiasing masks for the MCU."""
from pathlib import Path
from PIL import ImageFont,Image,ImageDraw
import argparse
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument("font", help="Local Latin TTF, e.g. Bahnschrift")
parser.add_argument("--variable", action="store_true", help="Apply Bahnschrift weight and width axes")
parser.add_argument("--output", type=Path, default=Path(__file__).resolve().parents[1]/".local/fonts")
args=parser.parse_args()
args.output.mkdir(parents=True,exist_ok=True)
out=args.output/'type.h'
def rgb(s):
 r,g,b=bytes.fromhex(s);return ((r>>3)<<11)|((g>>2)<<5)|(b>>3)
colors=dict(BG='071118',SUB='0e1e29',MINT='55edce',INK='f5fbff',DIM='9bb4c3',SLATE='284150',FOG='c8dce6',DARK='072222',DOT='4af3d2')
with out.open('w') as fp:
 def add(s):print(s,file=fp)
 add('// Generated with build_type.py. Column-major gray masks, two pixels per byte.')
 for k,v in colors.items():add('#define %s 0x%04xu'%(k,rgb(v)))
 for k,a,b in [('paper','BG','INK'),('aqua','BG','MINT'),('gray','BG','DIM'),('dark','MINT','DARK'),('quiet','SUB','FOG'),('muted','SUB','DIM'),('mark','SUB','MINT')]:
  c1,c2=[bytes.fromhex(colors[i]) for i in (a,b)]
  values=[rgb(bytes(round(x+(y-x)*t/15) for x,y in zip(c1,c2)).hex()) for t in range(16)]
  add('static const uint16_t %s[]={%s};'%(k,','.join(hex(x) for x in values)))
 for key,fs,wt,wd,w,h,chars in [('hero',34,580,94,17,26,'0123456789'),('small',20,540,95,10,16,'0123456789'),('tag',12,650,91,8,10,''.join(chr(i) for i in range(32,91))),('title',14,540,95,10,14,''.join(chr(i) for i in range(32,127)))]:
  f=ImageFont.truetype(args.font,fs)
  if args.variable:f.set_variation_by_axes([wt,wd])
  add('static const uint8_t %s_bits[][%d]={'%(key,w*h//2))
  widths=[]
  for ch in chars:
   img=Image.new('L',(40,40)); d=ImageDraw.Draw(img)
   d.text((4,32),ch,font=f,anchor='ls',fill=255)
   l,t,r,b=img.getbbox() or (0,0,3,1)
   cell=Image.new('L',(w,h)); sy=32-{'hero':25,'small':15,'tag':9,'title':11}[key]
   k=min(w,r-l)
   glyph=img.crop((l,sy,r,sy+h))
   if r-l>w:glyph=glyph.resize((w,h),Image.Resampling.LANCZOS)
   p=(w-k)//2 if key in ('hero','small') else 0
   cell.paste(glyph,(p,0));widths.append(k)
   data=[round(cell.getpixel((x,y))/17)*16+round(cell.getpixel((x,y+1))/17) for x in range(w) for y in range(0,h,2)]
   add('{'+','.join(str(x) for x in data)+'},')
  add('};')
  if key in ['title','tag']:add('static const uint8_t %s_w[]={%s};'%(key,','.join(map(str,widths))))
