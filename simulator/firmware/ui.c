#include "ui.h"
struct entry { uint8_t id, requires; int8_t stock; unsigned char name[17]; };
static const struct entry menus[] = {
#include "menu.inc"
};
#define N (sizeof menus/sizeof menus[0])
unsigned ui_ais(unsigned f) {return (f==16197500u || f==16202500u);}
unsigned ui_event_for(unsigned key,unsigned flags,unsigned ms,unsigned standby) {
    if(key==UI_PTT_UP) return UI_RELEASE;
    if(flags&UI_PTT)return UI_IGNORE;
    if(key==UI_STAR && ms>=700)return UI_LOCK;
    if(flags&UI_KEYLOCK)return UI_DENIED;
    if(key==UI_PTT_DOWN)return (flags&(UI_AIS|UI_KISS))?UI_DENIED:UI_SIM_PTT;
    if(key==UI_HASH && standby && !(flags&UI_SCAN))return ms>5000?UI_GAME:UI_ZONE;
    switch(key){
    case UI_UP_KEY: case UI_CCW:return UI_UP;
    case UI_DOWN_KEY: case UI_CW:return UI_DOWN;
    case UI_MENU:return UI_OK;
    case UI_EXIT:return UI_BACK;
    default:return UI_IGNORE;
    }
}
unsigned ui_next(unsigned i,unsigned n,unsigned e){
    if(!n || i>=n)return 0;
    if(e==UI_DOWN)return i+1==n?0:i+1;
    if(e==UI_UP)return i?i-1:n-1;
    return i;
}
unsigned ui_first(unsigned i,unsigned n){
    if(n<=4||i<3)return 0;
    return i>=n-2?n-4:i-2;
}
unsigned ui_item(unsigned f,unsigned index){
    for(unsigned i=0;i<N;i++){
        if((menus[i].requires&f)!=menus[i].requires)continue;
        if(!index)return menus[i].id;
        index--;
    }
    return 0;
}
unsigned ui_count(unsigned f){
    unsigned n=0;
    for(unsigned i=0;i<N;i++) if((menus[i].requires&f)==menus[i].requires)n++;
    return n;
}
int ui_stock_slot(unsigned id){
    for(unsigned i=0;i<N;i++)if(menus[i].id==id)return menus[i].stock;
    return -1;
}
const unsigned char *ui_title(unsigned id){
    for(unsigned i=0;i<N;i++)if(menus[i].id==id)return menus[i].name;
    return 0;
}
