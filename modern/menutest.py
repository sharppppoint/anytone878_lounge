"""Offline ARM integration using the packaged CDD, real stock menu engine and Kitchen TNC."""
import sys,os,struct,json,hashlib,itertools
from pathlib import Path
from capstone import Cs,CS_ARCH_ARM,CS_MODE_THUMB
from unicorn.arm_const import UC_ARM_REG_SP,UC_ARM_REG_PC
from unicorn import UC_HOOK_MEM_WRITE
sys.path[:0]=[str(Path.cwd()/x) for x in ('tools','patches')]
import modbuild as mb,modemu
m=Path(os.environ['m']);d=m/'candidate';raw=next(d.glob('*.CDD')).read_bytes()
digest=hashlib.sha256(raw).hexdigest()
assert digest==json.loads((d/'verification.json').read_text())['firmware_sha256']
fw={k:v[0] for k,v in mb.firmware_symbols('uvii').items()}
sy={v:int(k,16) for k,v in [s.split() for s in (d/'mods.map').read_text().splitlines() if s and s[0]!='#']}
e=modemu.Emu(raw)
cs=Cs(CS_ARCH_ARM,CS_MODE_THUMB);cs.detail=True
site=0x804251a
bl=next(cs.disasm(e.read(site,4),site))
target=bl.operands[0].imm
assert bl.mnemonic=='bl' and target==sy['modern_menu']&~1
print('Testing',digest,'branch',hex(site),'->',hex(target))
def r(k):return e.r32(fw[k])
def b(k):return e.r8(fw[k])
def label(ptr):return e.read(ptr,24).split(b'\0')[0].decode('gbk')
def item(i):return label(e.r32(r('list_items')+i*4))
def call(k,*args):
 try:return e.call(fw[k],*args)
 except Exception:
  print(k,'pc',hex(e.u.reg_read(UC_ARM_REG_PC)));raise
radio=fw['radio_settings'];rec=fw['chan_rec_a']
e.w32(fw['cur_chan_rec'],rec);e.w32(fw['other_chan_rec'],fw['chan_rec_b'])
events=[];fallback=[];texts=[];windows=[]
def forbid(u):raise RuntimeError('unexpected state-changing call')
for k in ('chan_apply','settings_save_nand','chan_rec_save_current','ptt_press','rf_cmd_post'):e.stub(fw[k],forbid)
e.stub(fw['app_event_post'],lambda u:events.append(u.arg(0)))
e.stub(fw['paint_menu'],lambda u:fallback.append(True))
def win(u):
 x,y,x1,y1=[u.arg(i) for i in range(4)]
 assert 0<=x<=x1<160 and 0<=y<=y1<128
 windows.append((x,y,x1,y1))
def native(u):
 sp=u.u.reg_read(UC_ARM_REG_SP)
 x,y,w,h=[u.arg(i) for i in range(4)]
 assert 0<=x<x+w<=160 and 0<=y<y+h<=128 and h in (12,16)
 s=label(e.r32(sp));fg=e.r32(sp+4)&65535;bg=e.r32(sp+8)&65535
 assert fg!=bg and 0<len(s.encode('gbk'))*h//2<=w,(s,w,h)
 texts.append((x,y,w,h,s,fg,bg))
e.stub(fw['lcd_set_window'],win);e.stub(fw['lcd_write_cmd'],lambda u:None)
e.stub(fw['lcd_draw_text'],forbid)
entry=sy['type03']&~1
from unicorn import UC_HOOK_CODE
e.u.hook_add(UC_HOOK_CODE,lambda *args:native(e),begin=entry,end=entry)
def setup(mode,lang,bt=1,lim=0,record=1,board=1):
 e.w8(rec+8,mode);e.w8(radio+5,lang);e.w8(radio+0x34,lim);e.w8(0x20000dec,record)
 e.w8(fw['bt_module_ok'],bt);e.w8(fw['aprs_board_present'],board)
 call('menu_open',0)
 assert b('menu_depth')==1 and r('list_items')==0x200158a8
 assert b('screen_id')==13 and b('menu_node')==0
 assert r('list_count')==call('menu_top_hide_count',12)+1
 assert item(12).startswith('TNC Mode: ')
def move(i):
 for _ in range(15):
  if r('list_cursor')==i:return
  call('menu_key_updown',1)
 raise AssertionError(i)
painted=0
def draw(expected=None,stock=False):
 global painted
 texts.clear();windows.clear();fallback.clear()
 e.w32(fw['disp_dirty_bits'],events[-1])
 state=e.read(0x20000000,0x15000),e.read(0x20015858,0x1c78),len(events)
 e.call(target,count=3000000)
 assert e.u.reg_read(UC_ARM_REG_PC)==modemu.STOP
 assert state==(e.read(0x20000000,0x15000),e.read(0x20015858,0x1c78),len(events))
 if stock:
  assert fallback==[True] and not windows and not texts
  return
 assert not fallback and windows,(b('menu_depth'),b('menu_node'),b('menu_redraw'),r('list_count'),hex(r('list_items')),r('list_cursor'),expected)
 assert texts[1][4]=='%02d/%02d'%(r('list_cursor')+1,r('list_count'))
 rows=[t for t in texts if t[0]==28]
 assert len(rows)==min(4,r('list_count'))
 sel=[t[4] for t in rows if t[-1]==0x5779]
 assert sel==[expected],(sel,expected,texts)
 painted+=1
titles={row[4]:row[2] for row in json.loads((Path('patches/mods/modern/menu.json')).read_text()) if row[4]>0}
def expected(slot,lang):return titles.get(slot,item(slot)) if lang else item(slot)
for mode,lang,bt,lim,recflag in itertools.product(range(4),range(2),range(2),range(2),range(2)):
 setup(mode,lang,bt,lim,recflag)
 n=r('list_count');logical=[call('menu_top_vis_to_id',i) for i in range(n)]
 assert logical==sorted(set(logical)) and logical[-1]==12
 for index,k in enumerate(logical):
  assert r('list_cursor')==index
  draw(expected(k,lang))
  call('menu_key_updown',1)
 assert r('list_cursor')==0
 call('menu_key_updown',0);assert r('list_cursor')==n-1
print('PASS 64 main-menu configurations,',painted,'selected rows, real key up/down wraps and real hide map')
for lang in range(2):
 for mode,rf in ((1,1),(0,1),(1,0)):
  setup(mode,lang,record=rf)
  for ix in range(r('list_count')-1):
   setup(mode,lang,record=rf);move(ix);slot=call('menu_top_vis_to_id',ix)
   if slot in (3,10):continue
   call('menu_key_enter',0)
   assert b('menu_depth')==2 and r('menu_path')==slot
   for i in range(r('list_count')):
    move(i);draw(item(i))
   call('menu_key_back',0)
   assert b('menu_depth')==1 and r('list_cursor')==ix
   draw(expected(slot,lang))
print('PASS L2 bilingual entry, labels, cursor, back to correct L1 item;',painted,'total list displays')
setup(1,1)
for k,val in [('menu_depth',3),('menu_node',7),('screen_id',12),('rf_tx_active',1),('factory_test_mode',1),('popup_id',1),('menu_redraw',1),('list_type',2),('list_type',0x10),('list_type',0xc)]:
 prev=b(k);e.w8(fw[k],val);draw(stock=True);e.w8(fw[k],prev)
for k,val in [('list_items',0),('list_count',14),('list_cursor',13)]:
 prev=r(k);e.w32(fw[k],val);draw(stock=True);e.w32(fw[k],prev)
setup(1,1,board=0);move(11);call('menu_key_enter',0);assert r('list_count')==7;draw(stock=True)
print('PASS transitions, alerts, editors, unknown tables, missing APRS board revert to stock')
setup(1,1);move(12);draw('TNC Mode: Off');call('menu_key_enter',0)
assert b('menu_depth')==1 and events[-1]==0x607e5
draw('TNC Mode: On')
print('PASS actual TNC row toggle and repaint prior to p3. No real USB, TX or NAND.')
# Check every actual LCD data byte pair for representative screens.
frame=[-1]*20480;bus=[0,0]
def check():
 if windows:
  x,y,r0,z=windows[-1];assert bus[0]==2*(r0-x+1)*(z-y+1)
def win2(u):check();win(u);bus[0]=0
e.stubs[fw['lcd_set_window']&~1]=win2
def pulse(u,access,addr,size,val,user):
 if val!=8192:return
 x,y,r0,z=windows[-1];k=bus[0];bus[0]+=1;v=e.r32(0x4001180c)>>7&255
 if k&1:
  h=z-y+1;assert k//2<h*(r0-x+1)
  frame[(y+k//2%h)*160+x+k//2//h]=(bus[1]<<8)|v
 bus[1]=v
e.u.hook_add(UC_HOOK_MEM_WRITE,pulse,begin=0x40010c14,end=0x40010c17)
for name,ix,sub in [('menu',3,None),('aprs',11,3),('tnc',12,None),('settings',6,1)]:
 setup(1,1);move(ix)
 if sub is not None:call('menu_key_enter',0);move(sub)
 frame[:]=[-1]*20480;draw(item(sub) if sub!=None else expected(ix,1));check()
 assert min(frame)>=0
 (m/'logs'/(name+'.rgb565')).write_bytes(struct.pack('<20480H',*frame))
 (m/'logs'/(name+'.json')).write_text(json.dumps(texts,ensure_ascii=False))
print('PASS all LCD pulses, window bounds, 160x128 coverage, custom glyph bus writes checked, stock text forbidden. No modification of settings, cursor, RF or channel data.')
