/* UVII V4.00 only. p12 under lcd_bus_sem, no keyboard, TX, USB or persistent state. */
#include "ui.c"
extern volatile uint8_t menu_depth,menu_node,list_type,menu_redraw;
extern volatile uint32_t menu_path[20];
extern void paint_menu(void);

/* This build pins the pre-existing TNC layout. build checks table, labels and RAM. */
#define TNC_ITEMS_03 0x200158a8u
struct page03 { uint32_t table[2]; uint8_t slot,rows; };
static const struct page03 pages03[]={
 {{0x80a2690,0x80a26a0},0,4}, {{0x80a2478,0x80a2484},0,3},
 {{0x80a2ef0,0x80a2f04},1,5}, {{0x80a3438,0x80a3448},2,4},
 {{0x80a3c88,0x80a3c94},4,3}, {{0x80a3f98,0x80a3fb0},5,6},
 {{0x80a5c98,0x80a5ca4},6,3}, {{0x80a3688,0x80a3694},7,3},
 {{0x80a3668,0x80a3670},7,2}, {{0x80a3668,0x80a3670},7,1},
 {{0x80a3950,0x80a3964},8,5}, {{0x80a68d8,0x80a68e8},9,4},
 {{0x80a5108,0x80a50e8},11,8}
};
static const char *const *root03(unsigned lang,unsigned digital){
    /* Exact original bilingual pointer arrays, checked against both L1 descriptors. */
    return (const char *const *)((digital?0x80a2398u:0x80a2408u)+48u*lang);
}
static int known03(unsigned lang,unsigned slot,unsigned count,unsigned p){
    for(unsigned i=0;i<sizeof(pages03)/sizeof(*pages03);i++){
        const struct page03 *d=&pages03[i];
        if(d->slot==slot&&d->rows==count&&d->table[lang]==p)return 1;
    }
    return 0;
}
static const char *title03(unsigned slot,unsigned lang,const char *original){
    if(!lang||slot==0||slot>=12)return original;
    for(unsigned i=0;i<N;i++){
        if(menus[i].stock==(int)slot)return (const char *)ui_title(menus[i].id);
    }
    return original;
}
static int valid03(const char *s){
    unsigned p=(unsigned)s;
    if(p<0x8004000u||p>=0x80e7600u)return 0;
    for(unsigned j=0;j<16;j++){
        unsigned c=(uint8_t)s[j];
        if(!c)return j>0;
        if(c<32||c==255)return 0;
    }
    return 0;
}
static int tnc03(const char *s){
    if((unsigned)s!=0x80e8981u&&(unsigned)s!=0x80e8974u)return 0;
    const char *prefix="TNC Mode: O";
    for(unsigned i=0;i<11;i++)if(s[i]!=prefix[i])return 0;
    return (s[11]=='n'&&!s[12])||(s[11]=='f'&&s[12]=='f'&&!s[13]);
}
static void rect03(unsigned x,unsigned y,unsigned w,unsigned h,uint16_t col){
    if(!w||!h||x>=160||y>=128||w>160-x||h>128-y)return;
    start(x,y,w,h);
    for(unsigned n=w*h;n;n--)pixel(col);
    finish();
}
/* 12x12 masks, rows read left to right. */
static const uint16_t icons03[13][12]={
 {0x1f8,0x204,0x264,0x294,0x294,0x264,0x204,0x2f4,0x30c,0x204,0x1f8,0}, /* contacts */
 {0,0x7fe,0x801,0xc03,0xa05,0x909,0x891,0x861,0x801,0x801,0x7fe,0},
 {0x0f0,0x309,0x405,0x483,0x887,0x880,0x8c0,0x821,0x402,0x204,0x1f8,0},
 {0,0x780,0x840,0x87e,0x801,0xfff,0x801,0x801,0x801,0x801,0x7fe,0},
 {0x1e0,0x210,0x408,0x408,0x7f8,0x408,0x408,0x214,0x1ea,0x005,0x002,0},
 {0x060,0x198,0x204,0x402,0x7fe,0x492,0x492,0x7fe,0x402,0x204,0x198,0x060},
 {0,0x100,0x100,0xfff,0x100,0x100,0x010,0x010,0xfff,0x010,0x010,0},
 {0x0f0,0x30c,0x402,0x861,0x8f1,0x9f9,0x9f9,0x8f1,0x861,0x402,0x30c,0x0f0},
 {0x0f0,0x108,0x204,0x264,0x294,0x264,0x204,0x108,0x108,0x090,0x060,0},
 {0,0x030,0x030,0x130,0x134,0x534,0x535,0x535,0x535,0x535,0,0},
 {0x040,0x060,0x250,0x148,0x0d0,0x060,0x0d0,0x148,0x250,0x060,0x040,0},
 {0x0f0,0x30c,0x402,0x4f2,0x108,0x060,0x060,0x060,0x090,0x090,0x108,0x1f8},
 {0x060,0x060,0x090,0x090,0x1f8,0,0x7fe,0x801,0x951,0x801,0x7fe,0}
};
static void icon03(unsigned y,unsigned k,uint16_t fg,uint16_t bg){
    start(9,y,12,12);
    for(unsigned x=0;x<12;x++)for(unsigned j=0;j<12;j++)
        pixel((icons03[k][j]&(0x800u>>x))?fg:bg);
    finish();
}
static int show03(void){
    const uint8_t *rec=cur_chan_rec;
    unsigned lang=radio_settings[5],level=menu_depth,n=list_count,sel=list_cursor;
    const char *const *items=list_items;
    if(screen_id!=13||popup_id||factory_test_mode||rf_tx_active||menu_redraw||
       list_type!=1||lang>1||!n||sel>=n||n>13||
       (rec!=chan_rec_a&&rec!=chan_rec_b))return 0;
    unsigned digital=(rec[8]&3)!=0;
    const char *const *base=root03(lang,digital);
    unsigned slot=menu_path[0];
    const char *heading=lang?"\xd6\xf7\xb2\xcb\xb5\xa5":"MENU";
    /* TNC toggles in place on the final L1 enter node before task p3 runs. */
    if(level==1&&(menu_node==0||(menu_node==5&&sel+1==n))){
        if((unsigned)items!=TNC_ITEMS_03||n!=menu_top_hide_count(12)+1||
           menu_top_vis_to_id(n-1)!=12||!tnc03(items[12]))return 0;
        for(unsigned j=0;j<12;j++)if(items[j]!=base[j])return 0;
    }else if(level==2&&menu_node==7){
        if(!known03(lang,slot,n,(unsigned)items))return 0;
        heading=title03(slot,lang,base[slot]);
    }else return 0;
    const char *rows[4];uint8_t keys[4];
    unsigned top=ui_first(sel,n);
    for(unsigned j=0;j<4&&j+top<n;j++){
        unsigned k=top+j;
        if(level==1){
            k=menu_top_vis_to_id(k);
            if(k>12||(k==12&&top+j!=n-1))return 0;
            rows[j]=title03(k,lang,items[k]);
        }else rows[j]=items[k];
        if(!(level==1&&k==12)&&!valid03(rows[j])){
            /* Chinese titles in our own constant menu table are also valid. */
            if(level!=1||!lang||!k||rows[j]==items[k])return 0;
        }
        keys[j]=k;
    }
    if(screen_id!=13||menu_depth!=level||sel!=list_cursor||list_items!=items||popup_id)return 0;
    uint16_t fg=ui_fg_color,bg=ui_bg_color;
    char counter[8];char *s=number(counter,sel+1,2);*s++='/';number(s,n,2);
    rect03(0,0,160,17,BG);rect03(0,17,160,1,SLATE);
    type03(8,3,102,12,heading,MINT,BG);
    type03(112,3,46,12,counter,DIM,BG);
    for(unsigned j=0;j<4;j++){
        unsigned y=18+22*j,idx=j+top;
        int active=sel==idx;
        uint16_t b=active?MINT:BG,f=active?DARK:INK;
        rect03(0,y,160,22,b);
        if(idx>=n)continue;
        if(level==1)icon03(y+5,keys[j],active?DARK:MINT,b);
        else{
            char tag[4];number(tag,idx+1,2);
            type03(5,y+5,22,12,tag,active?DARK:DIM,b);
        }
        type03(28,y+3,126,16,rows[j],f,b);
    }
    if(n>4){
        unsigned h=88*4/n;
        rect03(157,18,3,88,SLATE);rect03(157,18+(88-h)*top/(n-4),3,h,FOG);
    }
    rect03(0,106,160,1,SLATE);rect03(0,107,160,21,SUB);
    type03(8,111,48,12,lang?"\xc8\xb7\xb6\xa8":"OK",MINT,SUB);
    type03(lang?122:113,111,lang?36:46,12,lang?"\xb7\xb5\xbb\xd8":"BACK",FOG,SUB);
    ui_fg_color=fg;ui_bg_color=bg;
    return 1;
}
void modern_menu(void){
    ACTIVE=0;
    if(!show03())paint_menu();
}
