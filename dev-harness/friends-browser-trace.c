/* Address-only observer of the actual original scheduled Friends interpreter.
 * No register values, PC, ROM, EEPROM, guessed radio, host writes or sockets. */
#include "friends-browser-trace.h"
#include "t7_internal.h"
#include <string.h>
enum{MAX_RECORDS=4096};
static uint32_t events[MAX_RECORDS*3];
static unsigned capacity,count,dropped;
static uint64_t elapsed;
static bool stepping,finished;
static bool friends(void){return g_initialised&&g_rom_loaded&&t7_is_friends();}
bool friends_browser_active(void){return capacity!=0&&!finished;}
void friends_browser_cancel(void){capacity=count=dropped=0;elapsed=0;stepping=finished=false;memset(events,0,sizeof events);}
bool friends_browser_begin(unsigned cap){if(!friends()||friends_browser_active()||!cap||cap>MAX_RECORDS)return false;friends_browser_cancel();capacity=cap;return true;}
void friends_browser_enter(void){stepping=friends_browser_active()&&friends();}
void friends_browser_leave(uint8_t cycles){if(stepping){elapsed+=cycles;stepping=false;if(elapsed>120000000u)finished=true;}}
void friends_browser_note(uint16_t addr,bool write){
 unsigned reg=addr&255u;
 if(!stepping||!friends()||(addr>>12)!=3||!((reg>=0x11&&reg<=0x16)||(reg>=0x70&&reg<=0x7f)))return;
 if(count>=capacity){if(dropped!=UINT32_MAX)dropped++;return;}
 events[3*count]=(uint32_t)elapsed;events[3*count+1]=addr;events[3*count+2]=write;count++;
}
uint32_t friends_browser_finish(void){if(!capacity||stepping||!friends())return UINT32_MAX;finished=true;return count;}
uint64_t friends_browser_elapsed(void){return elapsed;}
uint32_t friends_browser_dropped(void){return dropped;}
uint32_t *friends_browser_events(void){return finished?events:NULL;}
