#include "friends-browser-trace.h"
int friends_trace_open(unsigned n){return t7_open_local(1,n);}
int friends_trace_start(unsigned cap){return opened&&friends_browser_begin(cap);}
int friends_trace_tick(unsigned us){return t7_tick_microseconds(us);}
int friends_trace_checkpoint(void){return !friends_browser_active()&&t7_capture_pair();}
int friends_trace_restore(void){return !friends_browser_active()&&t7_restore_pair_once();}
int friends_trace_running(void){return friends_browser_active();}
void friends_trace_clear(void){friends_browser_cancel();}
uint32_t friends_trace_count(void){return friends_browser_finish();}
uint32_t friends_trace_drops(void){return friends_browser_dropped();}
uint64_t friends_trace_cycles(void){return friends_browser_elapsed();}
uint32_t *friends_trace_events(void){return friends_browser_events();}
