#include "cjk.h"
static int glyphindex(unsigned code){
    unsigned l=0,r=sizeof codepoints/sizeof codepoints[0];
    while(l<r){
        unsigned p=(l+r)/2;
        if(codepoints[p]==code)return (int)p;
        if(codepoints[p]<code)l=p+1;else r=p;
    }
    return -1;
}
/* Inspectable boundary for emulator. Draw local masks, with native fallback for
 * unknown double-byte glyphs only. Never truncate between GBK lead/trail. */
__attribute__((noinline)) void type03(unsigned x,unsigned y,unsigned w,unsigned h,
        const char *s,uint16_t fg,uint16_t bg){
    const uint16_t *pal=bg==MINT?dark:bg==SUB?(fg==MINT?mark:quiet):
                        fg==MINT?aqua:fg==DIM?gray:paper;
    if(y>127||h>128-y||x>=160||w>160-x||h<12)return;
    unsigned end=x+w;
    unsigned yy=h>=14?y+(h-14)/2:(y?y-1:0);
    if(yy+14>128)return;
    const uint8_t *p=(const uint8_t*)s;
    for(unsigned count=0;count<24&&*p&&x<end;count++){
        unsigned c=*p++;
        if(c>=0x81&&c<=0xfe){
            if(!*p)break;
            unsigned trail=*p;
            if(trail>=0x40&&trail<=0xfe&&trail!=0x7f){
                p++;
                if(x+14>end)break;
                int k=glyphindex((c<<8)|trail);
                if(k<0){
                    char pair[4]={(char)c,(char)trail,0,0};
                    uint16_t f=ui_fg_color,b=ui_bg_color;
                    ui_fg_color=fg;ui_bg_color=bg;
                    lcd_draw_text(x+1,yy+1,12,12,12,pair,0,2);
                    ui_fg_color=f;ui_bg_color=b;
                }else{
                    const uint8_t *data=masks[k];
                    start(x,yy,14,14);
                    for(unsigned j=0;j<49;j++){
                        unsigned v=data[j];
                        for(unsigned i=0;i<4;i++,v>>=2)pixel(pal[5*(v&3)]);
                    }
                    finish();
                }
                x+=15;continue;
            }
        }
        unsigned g=(c>=32&&c<=126?c:'?')-32;
        unsigned dx=title_w[g];
        if(x+dx>end)break;
        if(c!=' '){
            const uint8_t *data=title_bits[g];
            start(x,yy,dx,14);
            for(unsigned i=0;i<dx*7;i++){
                unsigned v=data[i];pixel(pal[v>>4]);pixel(pal[v&15]);
            }
            finish();
        }
        x+=dx+1;
    }
}
