#ifndef UVII_MODERN_UI_H
#define UVII_MODERN_UI_H
#include <stdint.h>
/* Values describe UI state only. They do not grant permission to transmit. */
enum ui_flags { UI_DMR=1, UI_AIS=2, UI_KISS=4, UI_KEYLOCK=8, UI_PTT=16, UI_SCAN=32 };
enum ui_event { UI_IGNORE=0, UI_UP=1, UI_DOWN=2, UI_OK=3, UI_BACK=4,
 UI_LOCK=5, UI_GAME=6, UI_ZONE=7, UI_SIM_PTT=8, UI_RELEASE=9, UI_DENIED=10 };
enum ui_key { UI_STAR=11, UI_HASH=12, UI_MENU=13, UI_EXIT=14, UI_UP_KEY=15,
 UI_DOWN_KEY=16, UI_CW=17, UI_CCW=18, UI_PTT_DOWN=24, UI_PTT_UP=25 };
/* All frequencies in 10 Hz, like Kitchen. IDs are independent of visible index. */
unsigned ui_event_for(unsigned key,unsigned flags,unsigned held_ms,unsigned standby);
unsigned ui_ais(unsigned freq10);
unsigned ui_next(unsigned i,unsigned count,unsigned event);
unsigned ui_first(unsigned i,unsigned count);
unsigned ui_item(unsigned flags,unsigned visible);
unsigned ui_count(unsigned flags);
int ui_stock_slot(unsigned id);
const unsigned char *ui_title(unsigned id);
#endif
