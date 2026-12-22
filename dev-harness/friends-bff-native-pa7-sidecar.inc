/* Fixed generated-only native lane; no stock firmware input or production API.
 * PA7 digital active-low reference derives from Q3 collector in 2014 FCC schematic. */
#include "friends-bff-program.inc"
#include "t7_internal.h"
static bool bff_line_idle=true,bff_opened,bff_started;
uint8_t friends_generated_pa7(uint8_t current,uint8_t mask){
 if(!bff_opened||!t7_is_friends()||(mask&0x80))return current;
 return (current&0x7f)|(bff_line_idle?0x80:0);
}
int friends_bff_open(void){
 if(opened||bff_opened)return 0;
 memset(rom,0,sizeof rom);memset(rom+0x4000,0xea,sizeof rom-0x4000);
 memcpy(rom+0x4000,bff_program,sizeof bff_program);rom[0x7ffc]=0;rom[0x7ffd]=0xc0;
 /* Dedicated generated identity, not a retail SHA or caller-provided identity. */
 memcpy(identity,bff_identity,sizeof identity);
 bff_line_idle=true;bff_opened=true;
 if(!t7_open_local(1,sizeof rom)){bff_opened=false;return 0;}return 1;
}
int friends_bff_pulse(unsigned carrier,unsigned us){
 if(!bff_opened||carrier>1)return 0;
 if(carrier?(us!=540&&us!=150):(us!=270&&us!=650&&us!=210&&us!=1000&&us!=50000))return 0;
 if(carrier)bff_started=true;bff_line_idle=!carrier;return t7_tick_microseconds(us);
}
unsigned friends_bff_terminal(void){return BFF_TERMINAL;}
static bool bff_stage(unsigned pc,unsigned y,const uint8_t *ram){
 if(pc>=BFF_WAIT_START&&pc<BFF_WAIT_END&&y==0&&ram[0x82]==0){for(unsigned n=0;n<28;n++)if(ram[0x90+n])return false;return true;}
 static const uint8_t expected[28]={240,1,15,1,1,15,11,0,6,128,2,8,1,8,26,26,26,26,45,240,7,5,1,7,15,8,6,49};
 if(pc!=BFF_TERMINAL||y!=28||(ram[0x82]!=0xa1&&ram[0x82]!=0xe1))return false;
 for(unsigned n=0;n<28;n++)if(ram[0x90+n]!=(expected[n]^(n==9&&ram[0x82]==0xe1?1:0)))return false;
 return true;
}
int friends_bff_capture(void){return bff_opened&&bff_line_idle&&(!bff_started||g_cpu.pc==BFF_TERMINAL)&&bff_stage(g_cpu.pc,g_cpu.y,g_wram)&&t7_capture_pair();}
int friends_bff_restore(void){
 if(!bff_opened||!bff_line_idle||!bff_stage(slice[44]|((unsigned)slice[45]<<8),slice[48],slice+64+T7_CPUREG_SIZE))return 0;
 return t7_restore_pair_once();
}
