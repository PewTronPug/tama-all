/* Generated native gate/queue cases only. No ROM, retail IR bytes, or data writes. */
#include <assert.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include "tc_all.c"
#include "color-ir-native-endpoint.inc"

static Emu *guest(void){
 Emu *e=calloc(1,sizeof *e);assert(e);tc_profile_idl(&e->dev);periph_init(e);return e;
}
static void tick_at(Emu *e,uint64_t target){
 const uint32_t delta=(uint32_t)(target-e->cycles);
 e->cycles=target;periph_tick(e,delta);e->last_tick=target;
}
static void suite(unsigned model){
 Emu *e=guest(),*other=guest();
 // Synthetic RAM locations deliberately not claimed as real stock addresses.
 const uint32_t mode=e->dev.a0ram_base+0x100, ctx=e->dev.a0ram_base+0x180;
 const uint32_t obj=e->dev.a0ram_base+0x200;
 uint8_t source[]={4,5,6},out[4]={0};
 bool ps=model==LAB_IR_PS;
 assert(!lab_ir_endpoint_attach(e,11,mode,0));
 assert(!lab_ir_endpoint_attach(e,model,ps?0:mode,ps?ctx:0));
 assert(!lab_ir_endpoint_attach(e,model,ps?0xffffffff:0,ps?0:0xffffffff));
 assert(lab_ir_endpoint_attach(e,model,ps?mode:0,ps?0:ctx));
 assert(!lab_ir_endpoint_attach(other,model,ps?mode:0,ps?0:ctx));
 assert(!lab_ir_endpoint_offer(e,source,sizeof source));
 periph_write8(e,IR_TRIG,1);
 if(ps){assert(!lab_ir_endpoint_offer(e,source,sizeof source));e->a0ram[mode-e->dev.a0ram_base]=1;}
 assert(!lab_ir_endpoint_offer(other,source,sizeof source));
 assert(lab_ir_endpoint_offer(e,source,sizeof source));
 source[0]=99;
 if(!ps)assert(!ir_session(e));
 tick_at(e,320);assert(periph_read8(e,IR_RXDATA)==4);
 if(!ps){
   for(unsigned i=0;i<4;i++)e->a0ram[ctx-e->dev.a0ram_base+i]=(uint8_t)(obj>>(i*8));
   e->a0ram[obj-e->dev.a0ram_base+IR_CTX_STATE]=1;
 }
 tick_at(e,639);assert(!(periph_read8(e,IR_STAT)&1));
 tick_at(e,640);assert(periph_read8(e,IR_RXDATA)==5);
 tick_at(e,960);assert(periph_read8(e,IR_RXDATA)==6);
 periph_write8(e,IR_BASE,0xba);
 assert(!lab_ir_endpoint_take(e,out,sizeof out));
 tick_at(e,1279);assert(!lab_ir_endpoint_take(e,out,sizeof out));
 tick_at(e,1280);assert(lab_ir_endpoint_take(e,out,sizeof out)==1&&out[0]==0xba);
 uint8_t full[LAB_IR_CAP]={0};
 assert(lab_ir_endpoint_offer(e,full,sizeof full));
 assert(!lab_ir_endpoint_offer(e,source,sizeof source));
 periph_write8(e,IR_TRIG,0);
 tick_at(e,1600);assert(lab_ir_endpoint_faulted(e)&&!lab_ir_endpoint_offer(e,source,sizeof source));
 assert(!lab_ir_endpoint_detach(other));assert(lab_ir_endpoint_detach(e));
 assert(!g_ir.on&&!lab_ir.rx[0]&&!lab_ir.tx[0]);
 free(other);free(e);
}
static void overrun(unsigned model){
 Emu *e=guest();const bool ps=model==LAB_IR_PS;
 const uint32_t ram=e->dev.a0ram_base,mode=ram+0x100,ctx=ram+0x180;
 uint8_t incoming[]={0x31,0x32};
 assert(lab_ir_endpoint_attach(e,model,ps?mode:0,ps?0:ctx));
 periph_write8(e,IR_TRIG,1);if(ps)e->a0ram[mode-ram]=1;
 assert(lab_ir_endpoint_offer(e,incoming,sizeof incoming));
 tick_at(e,320);assert((periph_read8(e,IR_STAT)&1)&&!lab_ir_endpoint_faulted(e));
 tick_at(e,21119);assert(!lab_ir_endpoint_faulted(e)&&tc_ir_avail());
 tick_at(e,21120);assert(lab_ir_endpoint_faulted(e)&&lab_ir.count==1&&!tc_ir_avail());
 assert(periph_read8(e,IR_RXDATA)==0x31);assert(lab_ir_endpoint_detach(e));free(e);
}
int main(void){
 suite(LAB_IR_PS);suite(LAB_IR_IDL);overrun(LAB_IR_PS);overrun(LAB_IR_IDL);
 Emu *e=guest();
 e->dev.nfc_pn512=true;
 assert(!lab_ir_endpoint_attach(e,LAB_IR_IDL,0,e->dev.a0ram_base+0x100));
 e->dev.nfc_pn512=false;e->dev.ir_gpio=true;
 assert(!lab_ir_endpoint_attach(e,LAB_IR_IDL,0,e->dev.a0ram_base+0x100));
 free(e);
 puts("SYNTHETIC TEST ONLY: archived iD L context / P’s flag, exact bounded owned IR queue, guest MMIO timing, lost-arm fault, unread RX overrun quarantine, and teardown; no stock protocol or unlock.");
}
