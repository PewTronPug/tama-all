/* Generated MMIO regression only, no ROM, item framing, or remote peer. */
#ifdef NDEBUG
#error "Generated diagnostic requires active C assertions; compile with -UNDEBUG"
#endif
#include <assert.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "tc_all.c"

enum { CAP=8 };
static unsigned read_pos,write_pos,tx_count;
static uint8_t rx[CAP],tx[CAP];
int tc_ir_avail(void){return read_pos<write_pos;}
int tc_ir_in(void){assert(tc_ir_avail());return rx[read_pos++];}
void tc_ir_out(uint8_t b){assert(tx_count<CAP);tx[tx_count++]=b;}
static void enqueue(uint8_t b){assert(write_pos<CAP);rx[write_pos++]=b;}
static void tick_at(Emu *e,uint64_t target){
 assert(target>=e->cycles&&target-e->cycles<=UINT32_MAX);
 const uint32_t d=(uint32_t)(target-e->cycles);
 e->cycles=target;
 periph_tick(e,d);
 e->last_tick=target;
}
static Emu *fixture(void){
 Emu *e=calloc(1,sizeof *e);assert(e);
 tc_profile_idl(&e->dev);periph_init(e);
 assert(!e->dev.ir_gpio&&!e->dev.nfc_pn512);
 return e;
}
static void cleanup(void){
 // Harness-only reset: g_ir and the callback queues are deliberately not
 // checkpoint state. The original peripheral has no public reset API.
 memset(&g_ir,0,sizeof g_ir);memset(rx,0,sizeof rx);memset(tx,0,sizeof tx);
 read_pos=write_pos=tx_count=0;
}
int main(void){
 Emu *e=fixture();
 tc_ir_setup(0,0);
 periph_write8(e,IR_BAUD_LO,0);periph_write8(e,IR_BAUD_HI,0);
 const uint64_t byte_time=320; // 18.432 MHz profile, div=0, archived 8N1 formula.
 assert(ir_byte_cycles(e)==byte_time);

 enqueue(0x47);tick_at(e,1);
 assert(!tc_ir_avail()&&!(periph_read8(e,IR_STAT)&1));
 assert(periph_read8(e,0x300287)&0x08); // peer detect but no unarmed delivery
 periph_write8(e,0x300287,0x08);

 periph_write8(e,IR_TRIG,1); enqueue(0x12);enqueue(0x34);
 tick_at(e,1+byte_time-1);assert(!(periph_read8(e,IR_STAT)&1)&&read_pos==1);
 tick_at(e,1+byte_time);assert(periph_read8(e,IR_STAT)&1);assert(read_pos==2);
 assert(periph_read8(e,0x300286)&0x10); // native RX pending
 tick_at(e,1+2*byte_time);assert(read_pos==2); // unread byte delays next
 tick_at(e,1+66*byte_time-1);assert(read_pos==2);
 tick_at(e,1+66*byte_time);assert(read_pos==3);
 assert(periph_read8(e,IR_RXDATA)==0x34&&!(periph_read8(e,IR_STAT)&1));

 enqueue(0x56);tick_at(e,1+67*byte_time);assert(read_pos==4);
 assert((periph_read32(e,SIO_RX)&255)==0x56&&!(periph_read8(e,IR_STAT)&1));
 periph_write8(e,0x300286,0xff);
 periph_write8(e,0x300276,0x20); // choose native TX completion IRQ bit 5
 const uint64_t start=e->cycles;
 periph_write8(e,IR_BASE,0xa8);assert(tx_count==1&&tx[0]==0xa8);
 tick_at(e,start+byte_time-1);assert(!(periph_read8(e,IR_STAT)&2)&&!(periph_read8(e,0x300286)&0x20));
 tick_at(e,start+byte_time);assert((periph_read8(e,IR_STAT)&2)&&(periph_read8(e,0x300286)&0x20));
 periph_write32(e,SIO_TX,0xc3);assert(tx_count==2&&tx[1]==0xc3);

 cleanup();free(e);e=fixture();
 // Exercise second divisor through the same real native pacing routine.
 tc_ir_setup(0,0);periph_write8(e,IR_BAUD_LO,3);periph_write8(e,IR_BAUD_HI,0);
 assert(ir_byte_cycles(e)==1280);
 periph_write8(e,IR_TRIG,1);enqueue(0x41);
 tick_at(e,1279);assert(!(periph_read8(e,IR_STAT)&1)&&tc_ir_avail());
 tick_at(e,1280);assert(periph_read8(e,IR_RXDATA)==0x41&&!tc_ir_avail());
 cleanup();free(e);e=fixture();
 // P's stock runtime uses the same iD L device profile with osc3=18432000
 // and nfc_pn512=false; the synthetic mode flag is deliberately arbitrary.
 const uint32_t flag=0x100; // synthetic on-chip RAM; not a retail address claim.
 tc_ir_setup(flag,0);periph_write8(e,IR_TRIG,1);enqueue(0x77);
 tick_at(e,byte_time);assert(!tc_ir_avail()&&!(periph_read8(e,IR_STAT)&1)); // zero/closed mode
 e->a0ram[flag]=1;enqueue(0x88); // generated item-session flag, no content protocol
 tick_at(e,2*byte_time);assert(periph_read8(e,IR_RXDATA)==0x88);
 e->a0ram[flag]=2;enqueue(0x99);
 tick_at(e,3*byte_time);assert(periph_read8(e,IR_RXDATA)==0x99);
 enqueue(0xdd);cleanup();assert(!g_ir.on&&!g_ir.rx_next_at&&!g_ir.tx_ready_at&&!tc_ir_avail());
 enqueue(0xee);tick_at(e,4*byte_time);periph_write8(e,IR_BASE,0xab);
 assert(tc_ir_avail()&&tx_count==0&&!(periph_read8(e,IR_STAT)&1));
 cleanup();free(e);
 // Distinct runtime device branches: the archived iD profile maps IR_BASE
 // to its PN512 stub; Plus Color uses GPIO and does not execute UART RX.
 e=fixture();e->dev.osc3_hz=30000000;e->dev.nfc_pn512=true;periph_init(e);
 tc_ir_setup(0,0);periph_write8(e,IR_TRIG,1);enqueue(0x91);
 tick_at(e,10000);assert(tc_ir_avail()&&tx_count==0);
 cleanup();free(e);
 e=calloc(1,sizeof *e);assert(e);tc_profile_plus_color(&e->dev);periph_init(e);
 assert(e->dev.ir_gpio);tc_ir_setup(0,0);periph_write8(e,IR_TRIG,1);enqueue(0x92);
 tick_at(e,10000);assert(tc_ir_avail()&&!(periph_read8(e,IR_STAT)&1));
 cleanup();free(e);
 puts("SYNTHETIC TEST ONLY: archived IR MMIO passed unarmed peer detect, 320-cycle RX/TX, 1280-cycle divisor, unread overrun, SIO TX/RX, P's session gate, iD PN512 and Plus Color GPIO RX separation, teardown.");
 return 0;
}
