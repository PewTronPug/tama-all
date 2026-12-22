/* Address-only observer: no register/ROM data, no host writes, no peer
 * transport or guessed Bump registers. Only selected IO during real step. */
#include "friends-mmio-trace.h"
#include "t7_internal.h"
#include <string.h>
static FriendsTrace trace;
static unsigned capacity;
static bool stepping;
static bool friends_guest(void){return g_initialised&&g_rom_loaded&&t7_is_friends();}
void friends_trace_cancel(void){
 stepping=false;capacity=0;memset(&trace,0,sizeof trace);
}
bool friends_trace_begin(unsigned cap){
 if(!friends_guest()||capacity||!cap||cap>FRIENDS_TRACE_MAX)return false;
 friends_trace_cancel();capacity=cap;return true;
}
uint8_t friends_trace_step(void){
 if(!capacity||stepping||!friends_guest()||trace.elapsed_cycles>UINT64_MAX-255)return 0;
 stepping=true;
 const uint8_t elapsed=t7_cpu_step();
 stepping=false;
 trace.elapsed_cycles+=elapsed;
 return elapsed;
}
void friends_trace_note(uint16_t address,bool write){
 const uint8_t reg=(uint8_t)address;
 if(!stepping||!capacity||!friends_guest()||(address>>12)!=3||
    !((reg>=0x11&&reg<=0x16)||(reg>=0x70&&reg<=0x7f)))return;
 if(trace.count==capacity){
   if(trace.dropped<UINT32_MAX)trace.dropped++;
   return;
 }
 trace.events[trace.count++]=(FriendsTraceEvent){trace.elapsed_cycles,address,write};
}
bool friends_trace_finish(FriendsTrace *out){
 if(!capacity||stepping||!friends_guest()||!out)return false;
 *out=trace;friends_trace_cancel();return true;
}
