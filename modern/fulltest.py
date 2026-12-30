"""Exercise real ui_render and real OEM + Kitchen standby chain with local display IO sinks."""
from pathlib import Path
import os,sys,struct,hashlib
sys.path[:0]=[str(Path.cwd()/q) for q in ('tools','patches')]
import modbuild,modemu
from unicorn import UC_HOOK_CODE,UC_HOOK_MEM_WRITE
from unicorn.arm_const import UC_ARM_REG_PC
m=Path(os.environ['m']);d=m/'candidate';raw=next(d.glob('*.CDD')).read_bytes()
print('UI chain',hashlib.sha256(raw).hexdigest())
fw={k:v[0] for k,v in modbuild.firmware_symbols('uvii').items()}
sy={v:int(k,16)for k,v in [s.split()for s in (d/'mods.map').read_text().splitlines()if s and s[0]!='#']}
e=modemu.Emu(raw)
trace=[];wins=[];events=[];prims=[];pix=[0]*(97*160);seen=[False]*len(pix);bus=[0,0]
def forbid(u):raise AssertionError('unexpected radio operation')
for x in ('chan_apply','settings_save_nand','chan_rec_save_current','ptt_press','rf_cmd_post'):e.stub(fw[x],forbid)
def hook(k):
 p=(sy.get(k) or fw[k])&~1
 e.u.hook_add(UC_HOOK_CODE,lambda *args:trace.append(k),begin=p,end=p)
for k in ('ui_render','modern_paint','ais_paint','paint_standby','tnc_status_bar'):hook(k)
e.stub(fw['app_event_post'],lambda u:events.append(u.arg(0)))
e.stub(fw['status_bar_paint'],lambda u:None)
e.stub(0x800f8a0,lambda u:0)
for f in (0x802d05c,0x802d27e,fw['lcd_fill_rect_rounded'],fw['lcd_draw_text'],fw['lcd_blit_spi16'],fw['lcd_clear']):
 e.stub(f,lambda u,f=f:prims.append((hex(f),tuple(u.arg(i) for i in range(4)))))
def window(u):
 x,y,r,z=[u.arg(i) for i in range(4)]
 assert 0<=x<=r<160 and 13<=y<=z<=109,(x,y,r,z)
 wins.append((x,y,r,z));bus[0]=0
e.stub(fw['lcd_set_window'],window);e.stub(fw['lcd_write_cmd'],lambda u:None)
def pulse(u,access,addr,size,val,user):
 if val!=8192:return
 x,y,r,z=wins[-1];k=bus[0];bus[0]+=1;v=e.r32(0x4001180c)>>7&255
 if k&1:
  h=z-y+1;assert k//2<h*(r-x+1)
  idx=(y-13+k//2%h)*160+x+k//2//h
  pix[idx]=(bus[1]<<8)|v;seen[idx]=True
 bus[1]=v
e.u.hook_add(UC_HOOK_MEM_WRITE,pulse,begin=0x40010c14,end=0x40010c17)
rs=fw['radio_settings'];a=fw['chan_rec_a'];b=fw['chan_rec_b']
e.w32(fw['cur_chan_rec'],a);e.w32(fw['other_chan_rec'],b)
e.w32(fw['tx_freq_a'],43350000);e.w32(fw['rx_freq_a'],43850000);e.w32(fw['rx_freq_b'],14562500)
e.w8(rs+5,1);e.w8(rs+0x2d,1);e.w8(rs+0x4d,3);e.w8(a+8,1);e.w8(a+32,1);e.w8(a+33,1)
e.w16(fw['zone_chans_a'],5);e.w16(fw['zone_chans_a']+2,6)
def draw(mask,snap,expect=True):
 trace.clear();wins.clear();prims.clear();seen[:]=[False]*len(pix)
 e.w32(fw['disp_dirty_bits'],mask);before=(e.read(rs,256),e.read(a,256))
 try:e.call(fw['ui_render'],count=4500000)
 except Exception:print(hex(e.u.reg_read(UC_ARM_REG_PC)),trace,prims[:2]);raise
 assert e.u.reg_read(UC_ARM_REG_PC)==modemu.STOP and e.r32(fw['disp_dirty_bits'])==0
 assert before==(e.read(rs,256),e.read(a,256))
 assert trace==['ui_render','modern_paint','ais_paint','paint_standby','tnc_status_bar'],trace
 if expect:assert all(seen),(snap,len(wins))
 assert not any(p[0]==hex(fw['lcd_draw_text']) and 13<=p[1][1]<=109 for p in prims),prims
 if snap:
  (m/'logs'/(snap+'.rgb565')).write_bytes(struct.pack('<15520H',*pix))
 print(snap or 'update',hex(mask),len(wins),'windows',sum(seen),'pixels')
e.write(a+35,'北京中继'.encode('gbk')+bytes(8));draw(0x80000000|0x1d9068,'main')
e.w8(fw['zone_pos_a'],1);e.w32(fw['rx_freq_a'],43950000);e.write(a+35,'本地中继'.encode('gbk')+bytes(8))
draw(0xc804,'step');draw(0x271040,None)
e.w8(fw['ana_sq_open'],1);draw(0x20,'rx')
e.w8(fw['ana_sq_open'],0);draw(0x20,'resume')
e.w32(fw['rx_freq_b'],0);draw(0x220804,None);draw(0x1d9048,None)
assert events==[0x1d9048],events
e.w32(fw['rx_freq_b'],14562500);draw(0x20,None)
assert (m/'logs/step.rgb565').read_bytes()==(m/'logs/resume.rgb565').read_bytes()
assert (m/'logs/main.rgb565').read_bytes()!=(m/'logs/step.rgb565').read_bytes()
print('PASS: real display dispatch, split change flags, RX and restore, bounded retry, full LCD body coverage')
