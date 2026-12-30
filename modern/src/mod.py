"""Modern standby + bilingual menu for AT-D878UVII 4.00. Must follow AIS in the chain."""
import os,struct
from pathlib import Path
from unicorn import UC_HOOK_MEM_WRITE
from unicorn.arm_const import UC_ARM_REG_SP
NAME="modern"
VERSION=4
RAM=32
SOURCES=["modern.c"]
HOOKS=[dict(site=0x080424EA,orig="fdf7a1f9",asm="bl {modern_paint}",next="modern_next",stock="paint_standby",why="p12: preserve active status/softkeys, replace only idle body")]
HOOKS.append(dict(site=0x0804251A,orig="f7f759ff",asm="bl {modern_menu}",why="p12: Modern lists, original navigation and actions"))
def test(e,m,fw):
    assert m['model']=='uvii'
    sy=m['syms'];fn=sy['modern_paint'];rs=fw['radio_settings']
    a,b=fw['chan_rec_a'],fw['chan_rec_b'];flags=fw['disp_dirty_bits']
    screen=fw['screen_id'];live=[];fb=[-1]*(160*128);win=[0,0,0,0,0,0];events=[];text=[]
    capture=os.getenv('MODERN_CAPTURE')
    def check():
        x,y,r,z,n,_=win
        assert n==0 or n==2*(r-x+1)*(z-y+1),(x,y,r,z,n)
    def window(u):
        check()
        win[:]=[u.arg(i) for i in range(4)]+[0,0]
        x,y,r,z=win[:4]
        assert 0<=x<=r<160 and 13<=y<=z<=109,win
    def pulse(u,access,addr,size,val,user):
        if val!=8192:return
        k=win[4];win[4]+=1;v=e.r32(0x4001180c)>>7&255
        if k&1:
            x,y,r,z=win[:4];h=z-y+1
            assert k//2 < h*(r-x+1)
            fb[(y+k//2%h)*160+x+k//2//h]=(win[5]<<8)|v
        win[5]=v
    e.u.hook_add(UC_HOOK_MEM_WRITE,pulse,begin=0x40010c14,end=0x40010c17)
    def native(u):
        p=u.u.reg_read(UC_ARM_REG_SP)
        assert (u.arg(0),u.arg(1),u.arg(2),u.arg(3))==(8,62,144,12)
        text.append(u.read(u.r32(p+4),18).split(b'\0')[0])
    e.stub(fw['paint_standby'],lambda u:live.append(u.r32(flags)))
    e.stub(fw['lcd_set_window'],window);e.stub(fw['lcd_write_cmd'],lambda u:None)
    e.stub(fw['lcd_draw_text'],native)
    e.stub(fw['app_event_post'],lambda u:events.append(u.arg(0)))
    e.w32(fw['cur_chan_rec'],a);e.w32(fw['other_chan_rec'],b)
    e.w32(fw['rx_freq_a'],43850000);e.w32(fw['rx_freq_b'],14562500);e.w32(fw['tx_freq_a'],43350000)
    e.w8(rs+8,5);e.w8(rs+0x2d,1);e.w8(a+8,1);e.w8(a+32,1);e.w8(a+33,1)
    e.w16(fw['zone_chans_a'],22);e.write(a+35,b'BEIJING DMR')
    def call(mask=0xffffffff):
        e.w32(flags,mask);before=len(live)
        e.call(fn,count=4500000);check()
        assert e.r32(flags)==mask and len(live)==before+1
    def render(name):
        fb[:]=[-1]*(160*128);call()
        assert live[-1]&0x1d9048==0
        assert all(v>=0 for v in fb[13*160:110*160])
        assert all(v<0 for v in fb[:13*160]+fb[110*160:])
        if capture:
            Path(capture,name+'.rgb565').write_bytes(struct.pack('<'+str(97*160)+'H',*fb[13*160:110*160]))
    render('dual')
    fb[:]=[-1]*(160*128);call(0x8021)
    assert max(fb)==-1 and live[-1]==0x21
    for k in ['rf_tx_active','scan_mode','popup_id','factory_test_mode','screen_id']:
        e.w8(fw[k],1);call(0x20);e.w8(fw[k],0)
        assert max(fb)==-1 and live[-1]&0x20
    assert live[2]&0x1d9048==0x1d9048
    for scr in (2,9,13,0x22):
        e.w8(screen,scr);call();assert live[-1]==0xffffffff and max(fb)==-1
    e.w8(screen,0)
    for key in ('ana_sq_open','rx_audio_open'):
        e.w8(fw[key],1);call(0x271040);assert not (live[-1]&0x1d9048) and max(fb)>0
        e.w8(fw[key],0);call(0x20)
    for bad in (0,0x20018000,0xffffffff):
        e.w32(fw['cur_chan_rec'],bad);call();assert live[-1]&0x1d9048==0 and max(fb)>0
    e.w32(fw['cur_chan_rec'],b);e.w32(fw['other_chan_rec'],a);e.w8(rs+0x2c,1)
    e.w32(fw['rx_freq_a'],14562500);e.w32(fw['rx_freq_b'],43850000);e.w32(fw['tx_freq_a'],14502500)
    e.w16(fw['zone_chans_b'],127);e.write(b+35,b'LOCAL REPEATER')
    render('bmain')
    e.w8(rs+0x2d,0);e.w8(rs+0x16,1)
    e.w32(fw['rx_freq_a'],14550000);e.w32(fw['tx_freq_a'],14550000)
    render('single')
    if capture:
        e.w8(rs+0x16,0);e.w16(fw['zone_chans_b'],3999);e.w8(b+8,3);e.w8(b+32,15);e.w8(b+33,1)
        e.write(b+35,b'WWWWWWWWWWWWWWWW');render('long')
        e.write(b+35,bytes.fromhex('b1b1bea9')+bytes(12));e.w16(fw['ui_fg_color'],0xf800);e.w16(fw['ui_bg_color'],123)
        render('gbk');assert text==[]
        assert e.r16(fw['ui_fg_color'])==0xf800 and e.r16(fw['ui_bg_color'])==123
    assert len(events)==1 and events[0]==0x1d9048,events
    return 'RGB565 bus bounds and coverage, idle A/B, single, partial refresh, stock pass-through on call/entry/menu/scan/popup, invalid pointer placeholder, bounded retry, RX stays Modern'
