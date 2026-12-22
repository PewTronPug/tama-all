/* Isolated generated original Friends 6502 CPU fixture. The PA7 line is a
 * digital active-low envelope model inferred from the 2014 Bandai FCC
 * schematic Q3 collector. This is not a measured stock RF receiver. */
#include <assert.h>
#include <stdint.h>
#include <stdbool.h>
#include <stdio.h>
#include <string.h>
#include "t7_internal.h"
#include "friends-bff-program.inc"
extern int pp_web_t7_open(uint8_t*,uint32_t);
extern void pp_web_t7_run(uint32_t);
extern void pp_web_t7_battery(uint8_t*);
extern void pp_t7_close(void);
static uint8_t rom[786432],baseline[4098],after[4098];
static bool source_level=true; // PA7 collector idle high; fixed diagnostic only.
uint8_t friends_generated_pa7(uint8_t current,uint8_t mask){
 if(!t7_is_friends()||(mask&0x80))return current;
 return (current&0x7f)|(source_level?0x80:0);
}
static void advance(bool carrier,unsigned us){source_level=!carrier;pp_web_t7_run(us);}
static void byte(uint8_t b){
 advance(true,540);
 for(int bit=7;bit>=0;bit--){advance(false,(b>>bit)&1?650:270);advance(true,150);}
 advance(false,210);
}
static uint8_t first[19]={240,1,15,1,1,15,11,0,6,128,2,8,1,8,26,26,26,26,45};
static uint8_t second[9]={240,7,5,1,7,15,8,6,49};
static void run(unsigned fault){
 memset(rom,0,sizeof rom);memset(rom+0x4000,0xea,sizeof rom-0x4000);memcpy(rom+0x4000,bff_program,sizeof bff_program);rom[0x7ffc]=0;rom[0x7ffd]=0xc0;
 source_level=true;assert(pp_web_t7_open(rom,sizeof rom)&&t7_is_friends());
 advance(false,1000);pp_web_t7_battery(baseline);assert(g_wram[0x82]==0);
 for(unsigned i=0;i<19;i++)byte(first[i]^(fault==1&&i==9?1:0));
 advance(false,50000);advance(false,50000);
 for(unsigned i=0;i<(fault==2?8:9);i++)byte(second[i]);
 advance(false,1000);pp_web_t7_battery(after);
 for(unsigned i=0;i<19;i++)assert(g_wram[0x90+i]==(first[i]^(fault==1&&i==9?1:0)));
 for(unsigned i=0;i<(fault==2?8:9);i++)assert(g_wram[0x90+19+i]==second[i]);
 assert(g_wram[0x82]==(fault==1?0xe1:fault==2?0:0xa1));
 if(fault!=2)assert(g_cpu.pc==BFF_TERMINAL);
 assert(!memcmp(baseline,after,sizeof after));
 printf("SYNTHETIC TEST ONLY native PA7 envelope fault=%u result=%02x PC=%04x actual CPU bytes=%u unchanged EEPROM\n",fault,g_wram[0x82],g_cpu.pc,fault==2?27:28);
 pp_t7_close();
}
int main(void){run(0);run(1);run(2);puts("Generated original Friends PA7 digital envelope CPU decode, not retail Bump or physical capture.");}
