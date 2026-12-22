/* Private generated CPU transmitter, captures native PB3 output direction/data
 * after real instructions; no stock input, no radio access. */
#include "friends-bff-pb3-program.inc"
#include "t7_internal.h"
static uint32_t pb3_cycles,pb3_terminal_cycle,pb3_count,pb3_edge[32768];
static bool pb3_active,pb3_level,pb3_overflow;
void friends_pb3_observe(unsigned cycles){
 if(!pb3_active)return;
 pb3_cycles+=cycles;
 if(!pb3_terminal_cycle&&g_wram[0x82]==0xa1)pb3_terminal_cycle=pb3_cycles;
 bool level=(g_cpureg[0x15]&g_cpureg[0x16]&8)!=0;
 if(level==pb3_level)return;
 pb3_level=level;
 if(pb3_count>=32768){pb3_overflow=true;return;}
 pb3_edge[pb3_count++]=pb3_cycles;
}
int friends_pb3_open(void){
 if(opened||pb3_active)return 0;
 memset(rom,0,sizeof rom);memset(rom+0x4000,0xea,sizeof rom-0x4000);
 memcpy(rom+0x4000,pb3_program,sizeof pb3_program);rom[0x7ffc]=0;rom[0x7ffd]=0xc0;
 memcpy(identity,pb3_identity,sizeof identity);
 if(!t7_open_local(1,sizeof rom))return 0;
 pb3_active=true;return 1;
}
int friends_pb3_step(unsigned us){return pb3_active&&t7_tick_microseconds(us);}
unsigned friends_pb3_end(void){return pb3_terminal_cycle;}
unsigned friends_pb3_count(void){return pb3_overflow?0:pb3_count;}
const uint32_t*friends_pb3_edges(void){return pb3_edge;}
unsigned friends_pb3_done(void){return pb3_active&&g_cpu.pc==PB3_TERMINAL&&g_wram[0x82]==0xa1&&!pb3_level&&!pb3_overflow;}
int friends_pb3_state(void){return pb3_active&&(!pb3_cycles||friends_pb3_done())&&t7_capture_pair();}
