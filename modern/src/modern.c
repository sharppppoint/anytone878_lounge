/* AT-D878UVII V4.00. Called from ui_render in p12 with lcd_bus_sem already held.
 * No radio state changes. Active display flags are local to the paint pass.
 * The pending display events remain owned by stock. */
#include "fw.h"
#include "type.h"
extern void modern_next(void);
extern volatile uint8_t rx_audio_open;
extern uint8_t *volatile other_chan_rec;
extern volatile uint8_t chan_rec_a[128],chan_rec_b[128];
#define CS_SET (*(volatile uint32_t*)0x40010c10)
#define CS_CLR (*(volatile uint32_t*)0x40010c14)
#define BUS (*(volatile uint32_t*)0x4001180c)
#define ACTIVE (*(volatile uint32_t*)MOD_RAM)
#define MARK 0x55494d32u
#define BODY (8u|0x40u|0x1000u|0x8000u|0x10000u|0x40000u|0x80000u|0x100000u)
#define REDRAW (BODY & ~0x8000u)
static void start(unsigned x,unsigned y,unsigned w,unsigned h){
    lcd_set_window(x,y,x+w-1,y+h-1);
    lcd_write_cmd(0x2c); CS_CLR=1u<<12; CS_SET=1u<<10;
}
static inline void octet(uint8_t b){
    BUS=(BUS&0x807fu)|((unsigned)b<<7); CS_CLR=1u<<13; CS_SET=1u<<13;
}
static inline void pixel(uint16_t c){octet(c>>8);octet(c);}
static inline void finish(void){CS_SET=1u<<12;}
static void box(unsigned x,unsigned y,unsigned w,unsigned h,uint16_t c){
    if(!w||!h||x+w>160||y<13||y+h>110)return;
    start(x,y,w,h); for(unsigned i=w*h;i;i--)pixel(c); finish();
}
static void glyph(unsigned x,unsigned y,unsigned w,unsigned h,const uint8_t *p,const uint16_t *pal){
    if(!w||x+w>160||y<13||y+h>110)return;
    start(x,y,w,h);
    for(unsigned n=w*h/2;n;n--){uint8_t b=*p++;pixel(pal[b>>4]);pixel(pal[b&15]);}
    finish();
}
static unsigned text(unsigned x,unsigned y,const char *s,const uint16_t *pal,int name,int draw){
    unsigned edge=x;
    for(;*s;s++){
        unsigned k=(uint8_t)*s-32u;
        if(k>=(name?95u:59u))k='?'-32;
        unsigned w=name?title_w[k]:tag_w[k];
        if(x+w>154)break;
        if(draw)glyph(x,y,w,name?14:10,name?title_bits[k]:tag_bits[k],pal);
        edge=x+w;x=edge+1;
    }
    return edge;
}
static unsigned width(const char *s){return text(0,0,s,gray,0,0);}
static void label(unsigned x,unsigned y,const char *s,const uint16_t *pal){text(x,y,s,pal,0,1);}
static void right(unsigned y,const char*s,const uint16_t*pal){label(153-width(s),y,s,pal);}
static void side_badge(unsigned y,unsigned side,int bold){
    uint16_t col=bold?MINT:SLATE;
    if(bold){
        box(7,y,15,14,col);box(6,y+1,17,12,col);
    }else{
        box(6,y,17,14,col);box(7,y+1,15,12,SUB);
    }
    const char *v=side?"B":"A";
    label(6+(17-width(v))/2,y+2,v,bold?dark:quiet);
}
static void frequency(unsigned x,unsigned y,uint32_t value,int big){
    unsigned div=10000000;
    for(unsigned i=0;i<8;i++){
        unsigned d=(value/div)%10;div/=10;
        if(i==3){
            if(big){box(x+2,y+20,5,5,MINT);x+=9;}
            else {box(x+1,y+12,3,3,FOG);x+=5;}
        }
        if(big){glyph(x,y,17,26,hero_bits[d],i>=6?gray:paper);x+=17;}
        else {glyph(x,y,10,16,small_bits[d],quiet);x+=10;}
    }
}
static char *number(char *p,unsigned n,unsigned min){
    unsigned k=1;
    while(n/k>=10||min>1){k*=10;if(min)min--;}
    do{*p++=(char)('0'+n/k%10);k/=10;}while(k);
    *p=0;return p;
}
static const char *mode(unsigned m){
    switch(m&3){case 0:return "FM";case 1:return "DMR";case 2:return "A+D";default:return "D+A";}
}
static void channel(unsigned side,char *buf){
    if(radio_settings[0x15+side]==1){buf[0]='V';buf[1]='F';buf[2]='O';buf[3]=0;return;}
    unsigned pos=side?zone_pos_b:zone_pos_a;
    unsigned n=pos<250?(side?zone_chans_b:zone_chans_a)[pos]:0xffffu;
    buf[0]='C';buf[1]='H';buf[2]=0;
    if(n<4000){buf[2]=' ';number(buf+3,n+1,3);}
}
#include "font03.h"
static void title(const volatile uint8_t *r,unsigned vfo,unsigned rx){
    char s[18];unsigned i=0,local=0;
    if(!vfo)for(;i<16;i++){
        uint8_t b=r[0x23+i];
        if(b<32||b==0xff)break;
        if(b>126)local=1;
        s[i]=(char)b;
    }
    s[i]=s[i+1]=0;
    if(!i){
        const char *t=(rx==16197500u||rx==16202500u)?"AIS":(rx<30000000u?"VHF":"UHF");
        text(8,62,t,aqua,1,1);
        unsigned index=radio_settings[8];
        if(vfo&&index<10){
            unsigned step=freq_step_table[index];char *p=number(s,step/100,1);
            if(step%100){*p++='.';*p++='0'+step/10%10;if(step%10)*p++='0'+step%10;}
            *p++=' ';*p++='k';*p++='H';*p++='z';*p=0;
            box(42,65,1,8,SLATE);text(52,62,s,gray,1,1);
        }
        return;
    }
    if(local){
        type03(8,62,144,14,s,MINT,BG);
    }else{
        unsigned n=0;
        for(unsigned j=0;j<i;j++)n+=title_w[(uint8_t)s[j]-32]+1;
        if(n>147){
            while(n>134&&i){i--;n-=title_w[(uint8_t)s[i]-32]+1;}
            s[i]=0;
            for(unsigned k=0;k<3;k++)box(8+n+4*k,71,2,2,MINT);
        }
        text(8,62,s,aqua,1,1);
    }
}
static void body(const volatile uint8_t *r,const volatile uint8_t *sub,unsigned side,unsigned dual,
                 unsigned rx,unsigned tx,unsigned second,unsigned receiving){
    char b[14];
    box(0,13,160,66,BG);box(0,79,160,1,SLATE);box(0,80,160,30,SUB);
    side_badge(17,side,1);
    const char *m=mode(r[8]);
    label(30,19,m,paper);
    unsigned x=30+width(m)+6;
    box(x,20,1,8,SLATE);x+=6;
    if(receiving)label(x,19,"RX",aqua);
    else if((r[8]&3)&&r[0x20]<16){
        b[0]='C';char *p=number(b+1,r[0x20],1);
        *p++=' ';*p++='T';*p++='1'+(r[0x21]&1);*p=0;
        label(x,19,b,gray);
    }else label(x,19,!tx?"--":tx==rx?"DIR":(tx>rx?"RPT +":"RPT -"),gray);
    channel(side,b);right(19,b,aqua);
    frequency(7,34,rx,1);
    title(r,radio_settings[0x15+side],rx);
    if(dual){side_badge(88,1-side,0);right(90,sub?mode(sub[8]):"--",muted);}
    else{label(8,90,"TX",mark);right(90,"MHZ",muted);}
    if(dual?second:tx)frequency(30,87,dual?second:tx,0);
    else label(30,90,"---.-----",quiet);
}
/* Display-only snapshot, valid for the duration of the p12 paint pass. */
struct screen_cache { uint32_t mark, rx, tx, second, layout, channels, retry; };
_Static_assert(sizeof(struct screen_cache)<=MOD_RAM_SIZE,"standby cache");
#define CACHE ((volatile struct screen_cache *)MOD_RAM)
static int valid(uint32_t f){return f>=10000000u&&f<60000000u;}
static int idle_screen(void){
    return !screen_id&&!popup_id&&!factory_test_mode&&!scan_mode&&!rf_tx_active&&
           !radio_settings[0x21];
}
static int ptr_ok(const volatile uint8_t*p){return p==chan_rec_a||p==chan_rec_b;}
static void standby_retry(void){
    /* Exactly one request per interrupted frame, never spin if input stays invalid. */
    if(CACHE->retry!=MARK){CACHE->retry=MARK;app_event_post(BODY);}
}
void modern_paint(void){
    unsigned flags=disp_dirty_bits;
    int old=ACTIVE==MARK;
    if(!idle_screen()){
        ACTIVE=0;CACHE->retry=0;
        if(old)disp_dirty_bits=flags|BODY;
        modern_next();
        disp_dirty_bits=flags;
        return;
    }
    /* Last-heard footer, status bar and the AIS/TNC chain still run.
     * A carrier/squelch change alone does not release the idle body. */
    disp_dirty_bits=flags&~BODY;
    modern_next();
    disp_dirty_bits=flags;
    if(!idle_screen()){ACTIVE=0;standby_retry();return;}
    const volatile uint8_t *main=cur_chan_rec,*sub=other_chan_rec;
    unsigned side=radio_settings[0x2c],dual=radio_settings[0x2d];
    unsigned rx=rx_freq_a,second=rx_freq_b,tx=tx_freq_a;
    unsigned pos=zone_pos_a|((unsigned)zone_pos_b<<8)|
                 ((unsigned)radio_settings[0x1f]<<16)|((unsigned)radio_settings[0x20]<<24);
    if(side>1||dual>1||!ptr_ok(main)||!valid(rx)){
        if(old||CACHE->retry!=MARK||(flags&0x80000000u)){
            box(0,13,160,97,BG);
            label(8,25,"CH",gray);label(8,50,"---.-----",aqua);
        }
        ACTIVE=0;standby_retry();return;
    }
    unsigned receiving=(ana_sq_open||rx_audio_open);
    int sub_ok=ptr_ok(sub)&&sub!=main&&valid(second);
    unsigned layout=side|(dual<<1)|(receiving<<2)|((unsigned)sub_ok<<3)|
        ((unsigned)main[8]<<8)|((unsigned)radio_settings[0x15]<<16)|((unsigned)radio_settings[0x16]<<24);
    int refresh=!old||CACHE->rx!=rx||CACHE->second!=second||CACHE->tx!=tx||
        CACHE->layout!=layout||CACHE->channels!=pos||(flags&(REDRAW|0x80000000u));
    if(refresh){
        body(main,sub_ok?sub:0,side,dual,rx,valid(tx)?tx:0,sub_ok?second:0,receiving);
        CACHE->rx=rx;CACHE->tx=tx;CACHE->second=second;CACHE->layout=layout;CACHE->channels=pos;
    }
    ACTIVE=MARK;
    if(!idle_screen()||main!=cur_chan_rec||rx!=rx_freq_a||side!=radio_settings[0x2c]||
       sub!=other_chan_rec||second!=rx_freq_b||dual!=radio_settings[0x2d]||tx!=tx_freq_a||
       (dual&&!sub_ok)||(!dual&&!valid(tx))){
        standby_retry();return;
    }
    CACHE->retry=0;
}
#include "menu03.h"
