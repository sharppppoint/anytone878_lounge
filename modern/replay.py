"""Local-only CPU replay. Never opens a port. Reads but never exports channel contents."""
import sys,os,hashlib,struct
from pathlib import Path
import unicorn.arm_const as A
from unicorn import UC_HOOK_CODE
sys.path[:0]=[str(Path.cwd()/x) for x in ('tools','patches')]
import modbuild,modemu
m=Path(os.environ['m'])
base=Path(os.environ['MODERN_REPLAY'])
settings=(base/'02500000.block').read_bytes()
chans=(base/'00800000.block').read_bytes()
zones=(base/'01000000.block').read_bytes()
fw={k:v[0] for k,v in modbuild.firmware_symbols('uvii').items()}
def build(name):
 d=Path(os.environ['MODERN_RC1']) if name=='RC1' else m/'candidate'
 raw=next(d.glob('*.CDD')).read_bytes()
 print(name,hashlib.sha256(raw).hexdigest())
 sy={v:int(k,16) for k,v in [s.split() for s in (d/'mods.map').read_text().splitlines() if s and s[0]!='#']}
 e=modemu.Emu(raw)
 events=[];windows=[];passes=[];labels=[]
 def call(addr,*v):
  try:
   res=e.call(fw[addr] if isinstance(addr,str) else addr,*v,count=4500000)
   assert e.u.reg_read(A.UC_ARM_REG_PC)==modemu.STOP
   return res
  except Exception:
   print('error',addr,hex(e.u.reg_read(A.UC_ARM_REG_PC)));raise
 def stub(k,fn=lambda u:None):e.stub(fw[k] if isinstance(k,str) else k,fn)
 for k in ('dmr_state_clear','chan_apply','ui_alert_close','OSTimeDly',0x8062f38,0x806cf76,0x8026f76,0x8069d20,0x80829f6,0x805b850,0x80130bc):stub(k)
 rs=fw['radio_settings'];a=fw['chan_rec_a'];b=fw['chan_rec_b']
 def load(i,p):
  assert 0<=i<128
  off=i*64
  e.write(p,chans[off:off+64]+chans[8192+off:8256+off])
 stub('chan_rec_load',lambda u:load(u.arg(0),u.arg(1)))
 stub('app_event_post',lambda u:events.append(u.arg(0)))
 stub('lcd_draw_text',lambda u:labels.append(u.arg(1)))
 stub('lcd_set_window',lambda u:windows.append(tuple(u.arg(i) for i in range(4))))
 stub('lcd_write_cmd')
 stub('paint_standby',lambda u:passes.append(u.r32(fw['disp_dirty_bits'])))
 for k in ('ptt_press','rf_cmd_post','chan_rec_save_current'):
  stub(k,lambda u:(_ for _ in ()).throw(RuntimeError('IO attempt')))
 def setup(side=0):
  e.write(rs,settings[:256]);e.w8(rs+0x2c,side)
  for j,key in enumerate(['zone_chans_a','zone_chans_b']):
   off=settings[31+j]*512
   e.write(fw[key],zones[off:off+500])
   pos=settings[256+j*512+settings[31+j]];e.w8(fw['zone_pos_b' if j else 'zone_pos_a'],pos)
   load(e.r16(fw[key]+2*pos),b if j else a)
  call('sides_reload_freqs')
 def draw(mask):
  windows.clear();passes.clear();labels.clear()
  e.w32(fw['disp_dirty_bits'],mask);call(sy['modern_paint'])
  assert len(passes)==1 and e.r32(fw['disp_dirty_bits'])==mask
  if passes[0]&0x1d9048:return 'stock'
  return 'modern' if windows else 'no redraw'
 setup()
 print('power-up',draw(0xffffffff),'GBK stock calls',len(labels))
 for side in (0,1):
  setup(side);counts={};flags=set();native=0
  for i in range(12):
   events.clear()
   call(0x80161fc,int(i<6))
   flags.add(tuple(hex(k) for k in events))
   result=draw(events[0]|events[1])
   native+=len(labels)
   counts[result]=counts.get(result,0)+1
  print('channel step side',side,counts,'LCD stock calls',native,'flags',flags)
  if name=='RC2':assert counts=={'modern':12} and not native
 # Replay the MR Up/Down branch independently from the channel knob.
 for addr in ('ui_popup_close',0x801b65a,0x80626f4,0x8062708,'zone_name_read'):stub(addr)
 e.w8(0x200003b0,3);e.w8(0x200048a4,7);e.w8(0x200048c4,0)
 def loadlist(u):
  side=e.r8(rs+0x2c);zone=e.r8(rs+31+side)
  assert 0<=zone<3
  e.write(fw['zone_chans_b' if side else 'zone_chans_a'],zones[512*zone:512*zone+500])
 stub('zone_chans_load',loadlist)
 stub('zone_pos_saved',lambda u:settings[256+512*u.arg(1)+u.arg(0)])
 for side in (0,1):
  setup(side);seen=set()
  for direction in (1,1,1,0,0,0):
   events.clear();call(0x801860a,direction)
   seen.add(e.r8(rs+31+side))
   assert events[-2:]==[0x15f0c0,0x220804],events
   assert draw(events[-2]|events[-1])=='modern'
   if name=='RC2':assert not labels
  assert len(seen)==3,seen
  print('zone step side',side,'6 up/down changes on 3 zones')
 setup()
 for k,addr,t in [('squelch',fw['ana_sq_open'],1),('RX',fw['rx_audio_open'],1),('D2C',0x20000d2c,1),('TX freq',fw['tx_freq_a'],0),('sub freq',fw['rx_freq_b'],0),('call',fw['screen_id'],9),('scan',fw['scan_mode'],2),('popup',fw['popup_id'],3),('TX',fw['rf_tx_active'],1)]:
  write,read=(e.w32,e.r32) if 'freq' in k else (e.w8,e.r8)
  orig=read(addr);write(addr,t)
  state=draw(0x27d844);write(addr,orig);after=draw(0x20)
  print(k,state,'then',after)
  if name=='RC2':
   assert state==('stock' if k in ('call','scan','popup','TX') else 'modern')
   if state=='stock':assert after=='modern'
 if name=="RC2":
  setup();total=0;miss=0
  for i in range(128):
   if chans[i*64] in (0,255):continue
   load(i,a);call("sides_reload_freqs");assert draw(0x271040)=="modern";total+=1;miss+=len(labels)
  print("Saved channel records exercised",total,"stock text calls",miss)
  assert total>0 and miss==0
 print('done')
for n in sys.argv[1:]:build(n)
