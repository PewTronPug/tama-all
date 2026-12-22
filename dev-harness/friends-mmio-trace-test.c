/* Real archived interpreter on a generated Friends test program only. */
#include <assert.h>
#include <stddef.h>
#include <stdio.h>
#include <string.h>
#include "friends-mmio-trace.h"
#include "t7_internal.h"
extern int pp_web_t7_open(uint8_t*,uint32_t);
extern void pp_t7_close(void);
static uint8_t image[786432],tamago[655360];
typedef struct {
 uint16_t pc;
 uint8_t a,x,y,s,p,irq;
 uint8_t regs[T7_CPUREG_SIZE],ram[T7_WRAM_SIZE],dram[T7_DRAM_SIZE];
} GuestState;
static GuestState run(bool observed){
 assert(pp_web_t7_open(image,sizeof image)&&t7_is_friends());
 t7_set_rom_bank(3);
 g_cpu.pc=0x6000;
 const uint8_t cycles[6]={2,4,4,4,4,4};
 if(observed){
   assert(!friends_trace_begin(0)&&!friends_trace_begin(FRIENDS_TRACE_MAX+1));
   assert(friends_trace_begin(3)&&!friends_trace_begin(3));
   (void)t7_io_read(0x3070); // Reads made by the host are not trapped.
 }
 // Host read above is on an inert control register; perform it in both controls.
 if(!observed)(void)t7_io_read(0x3070);
 for(unsigned n=0;n<6;n++)assert((observed?friends_trace_step():t7_cpu_step())==cycles[n]);
 assert(g_cpu.pc==0x6011);
 if(observed){
   FriendsTrace t;
   assert(friends_trace_finish(&t));
   assert(t.count==3&&t.dropped==1&&t.elapsed_cycles==22);
   assert(t.events[0].address==0x3070&&t.events[0].write&&t.events[0].instruction_cycle==2);
   assert(t.events[1].address==0x3016&&!t.events[1].write&&t.events[1].instruction_cycle==6);
   assert(t.events[2].address==0x3070&&!t.events[2].write&&t.events[2].instruction_cycle==14);
   assert(!friends_trace_finish(&t)&&!friends_trace_step());
   assert(friends_trace_begin(1));friends_trace_cancel();
   assert(!friends_trace_finish(&t)&&!friends_trace_step());
 }
 GuestState state={0};
 state.pc=g_cpu.pc;state.a=g_cpu.a;state.x=g_cpu.x;state.y=g_cpu.y;
 state.s=g_cpu.s;state.p=g_cpu.p;state.irq=g_irq_pending_any;
 memcpy(state.regs,g_cpureg,sizeof state.regs);memcpy(state.ram,g_wram,sizeof state.ram);
 memcpy(state.dram,g_dram,sizeof state.dram);
 pp_t7_close();
 return state;
}
int main(void){
 // Program: LDA #, STA selected status register, LDA port, LDA non-observed
 // SPI status, LDA observed control, then STA observed direction register.
 static const uint8_t program[]={0xa9,0x55,0x8d,0x70,0x30,0xad,0x16,0x30,
     0xad,0xb7,0x30,0xad,0x70,0x30,0x8d,0x15,0x30};
 memset(image+0x8000,0xea,sizeof image-0x8000);
 image[0x7ffd]=0xc0;
 memcpy(image+4u*0x8000u+0x2000u,program,sizeof program);
 // Native bank mapping verified by actual instruction behavior, not file labels.
 GuestState plain=run(false),traced=run(true);
 assert(plain.pc==traced.pc&&plain.a==traced.a&&plain.x==traced.x&&
   plain.y==traced.y&&plain.s==traced.s&&plain.p==traced.p&&plain.irq==traced.irq);
 assert(!memcmp(plain.regs,traced.regs,sizeof plain.regs)&&
   !memcmp(plain.ram,traced.ram,sizeof plain.ram)&&!memcmp(plain.dram,traced.dram,sizeof plain.dram));
 assert(!friends_trace_begin(1));
 assert(pp_web_t7_open(image,sizeof image)&&t7_is_friends()&&friends_trace_begin(1));
 pp_t7_close(); // Ordered native teardown must clear the observer epoch.
 assert(pp_web_t7_open(image,sizeof image)&&t7_is_friends());
 FriendsTrace stale;
 assert(!friends_trace_finish(&stale)&&!friends_trace_step()&&friends_trace_begin(1));
 pp_t7_close();
 memset(tamago,0xea,sizeof tamago);tamago[0x3ffc]=0;tamago[0x3ffd]=0xc0;
 assert(pp_web_t7_open(tamago,sizeof tamago)&&!t7_is_friends());
 assert(!friends_trace_begin(1)&&!friends_trace_step());
 pp_t7_close();
 puts("GENERATED ONLY: Friends interpreter actual port/MMIO metadata order and instruction cycles, bounded overflow and non-observer CPU/IRQ/IO/RAM equivalence. No bus or Bump verification.");
}
