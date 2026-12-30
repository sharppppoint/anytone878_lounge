import sys,hashlib,struct,json,subprocess,os,shutil
from pathlib import Path
sys.path[:0]=[str(Path.cwd()/x) for x in ('tools','patches')]
import modbuild as mb,hcfg,model
sha=lambda b:hashlib.sha256(b).hexdigest()
m=Path(os.environ['m']); dest=Path(os.environ['dest'])
assert __debug__ and '14.0.' in subprocess.check_output(['clang','--version'],text=True)
mods='tnc ais scope knobmenu fastscan scanstay snake modern'.split()
stem=hcfg.MODELS['uvii']['stem']
def stock(ext):
 b=hcfg.fw_path('uvii',ext).read_bytes()
 assert sha(b)==hcfg.MODELS['uvii']['sha256'][ext] and b==(dest/'firmware'/(stem+'.'+ext)).read_bytes()
 return b
a=stock('CDD')
assert len(a)==931392 and struct.unpack_from('<I',a)[0]==0x20015858
for f in ('ui.c','ui.h','menu.inc','menu.json'):
 assert (Path('patches/mods/modern')/f).read_bytes()==(dest/'simulator'/'firmware'/f).read_bytes()
def build(mods=mods):
 subprocess.run([sys.executable,'-I','patches/modbuild_stock.py','--model','uvii',*mods],check=True)
 d=Path('out')/('D878UVII_V4.00_stock+'+'+'.join(n for n in mods if n!='snake'))
 files={f.name:f.read_bytes() for f in d.iterdir() if f.is_file()}
 assert len(files)==5
 return files
old=build(mods[:-1])[stem+'.CDD']
assert sha(old)=='682f4e4402c7c9b69100592829dbd0e7b5a6afefb92676135aefead832240b68'
files=build()
b=files[stem+'.CDD']
assert b==next(v for k,v in files.items() if k.endswith('.bin')) and len(b)==len(old)==989184
assert a[:512]==b[:512] and b[-2048:]==b'\xff'*2048
for ext,off in [('spi',6),('CDI',260)]:
 data=bytearray(stock(ext));struct.pack_into('<I',data,off,len(b));assert data==files[stem+'.'+ext]
M=model.get('uvii')
sites=[];allowed=set()
for name in mods:
 for h in mb.load_mod(name).HOOKS:
  if h.get('sw_aprs'):continue
  site,orig=M.port(h['site'],bytes.fromhex(h['orig']))
  idx=site-hcfg.BASE
  assert 512<=idx<len(a)-len(orig) and a[idx:idx+len(orig)]==orig!=b[idx:idx+len(orig)]
  sites.append([name,hex(site),len(orig)]);allowed.update(range(idx,idx+len(orig)))
changed={i for i in range(len(a)) if b[i]!=a[i]}
assert changed<=allowed
assert sites[-2:]==[['modern','0x80424ea',4],['modern','0x804251a',4]]
header=mb.AREA-hcfg.BASE
assert b[header:header+8]==b'D878MODS' and struct.unpack_from('<HHI',b,header+8)==(1,8,mb.AREA_END)
entry=header+16+7*32
for j,n in enumerate(mods):
 pos=header+16+j*32
 assert b[pos:pos+12].rstrip(b'\0').decode()==n
version,boot,ptr,length,ram,size=struct.unpack_from('<HHIIII',b,entry+12)
assert (version,boot,ptr,ram,size)==(4,0,0x080ed010,0x200174d0,32)
start=ptr-hcfg.BASE
assert old[start:]==b'\xff'*(len(old)-start) and b[start+length:]==b'\xff'*(len(b)-start-length)
delta={j for j in range(start) if old[j]!=b[j]}
allowed2=set(range(header+10,header+12))|set(range(entry,entry+32))
for _,addr,w in sites[-2:]:
 k=int(addr,16)-hcfg.BASE;allowed2.update(range(k,k+w));assert old[k:k+w]!=b[k:k+w]
assert delta<=allowed2 and b[header+16:entry]==old[header+16:entry] and b[header+1024:start]==old[header+1024:start]
assert b[0x90:0x94]==a[0x90:0x94] and b[0x81186-0x4000:0x8118a-0x4000]==a[0x81186-0x4000:0x8118a-0x4000]
print('PASS: all seven prior modules byte-identical. Original application changes vs seven-module baseline confined to 2 display BL sites.')
assert build()==files
info=dict(model='D878UV2',hardware='V100',stock_sha256=sha(a),firmware_sha256=sha(b),length=len(b),features=mods,sites=sites,changed_in_stock=len(changed),repeat_build='identical',stock_only_hooks=True,old_seven_code_identical=True,modern_size=length,code_remaining=mb.AREA_END-ptr-length,ram_remaining=mb.RAM_END-ram-size)
output=m/'candidate';output.mkdir(exist_ok=True)
for k,v in files.items():
 (output/k).write_bytes(v)
(output/'verification.json').write_text(json.dumps(info,indent=2))
print('PASS: repeat identical, code left',info['code_remaining'],'RAM left',info['ram_remaining'],'CDD',sha(b))
