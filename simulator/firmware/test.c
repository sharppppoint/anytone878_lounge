#include "ui.h"
#include <assert.h>
#include <stdio.h>
int main(void){
 for(unsigned f=0;f<64;f++){
  unsigned n=ui_count(f);
  assert(n==((f&UI_DMR)?17u:15u));
  assert(ui_item(f,n)==0 && ui_item(f,n-1)==17);
  for(unsigned i=0;i<n;i++){
   unsigned id=ui_item(f,i);
   assert(id&&ui_title(id)&&*ui_title(id));
   if(id==12||id==13)assert(f&UI_DMR);
  }
  assert(ui_event_for(UI_PTT_UP,f,0,1)==UI_RELEASE);
  if(f&(UI_AIS|UI_KISS|UI_KEYLOCK|UI_PTT))assert(ui_event_for(UI_PTT_DOWN,f,0,1)!=UI_SIM_PTT);
 }
 for(unsigned n=1;n<=256;n++)for(unsigned i=0;i<n;i++){
  unsigned x=ui_first(i,n);
  assert(x<=i && i<x+4 && (n<4 || x+4<=n));
  assert(ui_next(ui_next(i,n,UI_DOWN),n,UI_UP)==i);
 }
 assert(ui_ais(16197500)&&ui_ais(16202500)&&!ui_ais(16202501));
 assert(ui_event_for(UI_HASH,0,5000,1)==UI_ZONE);
 assert(ui_event_for(UI_HASH,0,5001,1)==UI_GAME);
 assert(ui_event_for(UI_HASH,UI_SCAN,5100,1)!=UI_GAME);
 assert(ui_stock_slot(7)==11 && ui_stock_slot(8)==-1);
 puts("PASS C: 64 states, menu visibility, 1-256 rows, guards and keys");
}
