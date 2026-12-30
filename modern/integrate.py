"""Exercise the final call chain without touching a serial port."""
import sys,os,struct,json,hashlib
from pathlib import Path
sys.path[:0]=[str(Path.cwd()/i) for i in ('tools','patches')]
import modbuild,modemu,flash
from unicorn.arm_const import UC_ARM_REG_SP,UC_ARM_REG_PC
from unicorn import UC_HOOK_CODE,UC_HOOK_MEM_WRITE
from capstone import Cs,CS_ARCH_ARM,CS_MODE_THUMB
d=Path(os.environ['m'])/'candidate'
img,pkg=flash.find_files(d)
assert flash.MODEL.detect(img)=='uvii' and not flash.SF.image_has_selfflash(img)
raw=pkg['cdd']
assert pkg['start']==0x8004000 and pkg['hw']==b'V100'
info=json.loads((d/'verification.json').read_text())
assert hashlib.sha256(raw).hexdigest()==info['firmware_sha256']
e=modemu.Emu(raw)
fw={k:v[0] for k,v in modbuild.firmware_symbols('uvii').items()}
sy={v:int(k,16) for k,v in [s.split() for s in (d/'mods.map').read_text().splitlines() if s and s[0]!='#']}
c=Cs(CS_ARCH_ARM,CS_MODE_THUMB);c.detail=True
target=next(c.disasm(e.read(0x080424ea,4),0x080424ea)).operands[0].imm
assert target==sy['modern_paint']&~1
seq=[]
def hook(k):
 addr=(sy[k] if k in sy else fw[k])&~1
 e.u.hook_add(UC_HOOK_CODE,lambda *args:seq.append(k),begin=addr,end=addr)
for k in ['modern_paint','ais_paint','paint_standby','tnc_status_bar']:hook(k)
e.stub(fw['status_bar_paint'],lambda u:seq.append('status'))
e.stub(fw['lcd_draw_text'],lambda u:seq.append(u.read(u.r32(u.u.reg_read(UC_ARM_REG_SP)+4),3).decode('ascii')))
wins=[]
def win(u):
 x,y,r,z=[u.arg(i) for i in range(4)]
 assert 0<=x<=r<160 and 13<=y<=z<110
 wins.append((x,y,r,z))
e.stub(fw['lcd_set_window'],win);e.stub(fw['lcd_write_cmd'],lambda u:None)
e.stub(fw['lcd_fill_rect_rounded'],lambda u:None)
def unexpected(u):
 raise ValueError('unexpected change to radio settings or RF')
for x in ['chan_apply','settings_save_nand','chan_rec_save_current','ptt_press','rf_cmd_post']:e.stub(fw[x],unexpected)
rs=fw['radio_settings'];flags=fw['disp_dirty_bits']
a,b=fw['chan_rec_a'],fw['chan_rec_b']
e.w32(fw['cur_chan_rec'],a);e.w32(fw['other_chan_rec'],b)
e.w32(fw['tx_freq_a'],43350000);e.w32(fw['rx_freq_b'],14562500);e.w8(a+8,1)
e.write(a+35,b'BEIJING DMR');e.w8(rs+0x2d,1)
for mode,dual,rx in [('DMR',1,43850000),('TNC',0,14550000),('AIS',1,16197500)]:
 seq.clear();wins.clear();e.w8(rs+0x2d,dual);e.w32(fw['rx_freq_a'],rx)
 if mode!='DMR':e.w8(0x20015858+e.read(0x20015858,744).index(b'TNC1')+4,int(mode=='TNC'))
 e.w32(flags,0x001d9068)
 before=e.read(rs,256),e.read(a,256)
 try:e.call(target,count=4500000)
 except Exception:
  print('failed at',hex(e.u.reg_read(UC_ARM_REG_PC)),seq,wins[:3]);raise
 assert e.r32(flags)==0x001d9068 and before==(e.read(rs,256),e.read(a,256))
 assert seq[:5]==['modern_paint','ais_paint','paint_standby','tnc_status_bar','status'],seq
 if mode!='DMR':assert mode in seq,seq
 assert len(wins)>20
 print(mode,seq,len(wins),'windows; radio settings and records unchanged')
print('PASS: UVII header, branch target, actual compiled standby call chain with simulated status/text primitives')
