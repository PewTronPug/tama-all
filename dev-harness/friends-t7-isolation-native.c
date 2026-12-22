/* SYNTHETIC NEGATIVE TEST ONLY: Friends isolation from the archived
 * Tama-Go CPU receive/completion traps and optional T7_LINK LED hook.
 * No protocol guessed, no Friends Bump or retail media. */
#include <assert.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include "t7_internal.h"
int pp_web_t7_open(uint8_t*,uint32_t);
void figure_rom_set_active(const unsigned char*,unsigned);
void t7_figure_set(uint8_t);
static uint8_t friends[786432],tamago[655360];
static void noop_at(uint16_t pc,uint16_t next){
 g_cpu.pc=pc;t7_cpu_step();assert(g_cpu.pc==next);
}
int main(void){
 memset(friends+0x8000,0xea,sizeof friends-0x8000);
 // Retain generated zero first reset vector and select Friends via its
 // separate bank geometry. The test directly sets PC for single NOPs.
 friends[0x7ffc]=0x00;friends[0x7ffd]=0xc0;
 assert(pp_web_t7_open(friends,sizeof friends)&&t7_is_friends());
 t7_set_rom_bank(3);assert(g_rom_bank_id==3);
 assert(t7_read(0x60c4)==0xea&&t7_read(0x7926)==0xea);
 uint8_t packet[32],out[32];memset(packet,0x6b,sizeof packet);
 t7_ir_bridge_enable(1);
 t7_ir_bridge_rx(packet); // Queue in test host only; Friends must not consume.
 uint32_t activity=t7_ir_activity();
 uint8_t snapshot[32];memset(g_wram+0x200,0x19,32);
 memcpy(snapshot,g_wram+0x200,32);
 g_wram[0x5a]=0x41;g_wram[0x1b2]=0x42;g_wram[0xa3]=0x80;
 noop_at(0x60c4,0x60c5);
 assert(t7_ir_activity()==activity&&!memcmp(g_wram+0x200,snapshot,32));
 assert(g_wram[0x5a]==0x41&&g_wram[0x1b2]==0x42);
 noop_at(0x7926,0x7927);
 assert(!t7_ir_tx_pending()&&g_wram[0xa3]==0x80);
 // Control bits satisfy every non-model LED-hook condition.
 g_wram[0x32]=g_wram[0x5b]=0xfe;g_wram[0x220]=2;g_wram[0x221]=0x5b;
 t7_io_write(0x3016,0x18);assert(t7_ir_tx_take(out)==0);
 // A separate generated figure SPI read uses port B/bit4 and the SPI window,
 // not the IR CPU traps; never infer genuine Friends figure compatibility.
 static const uint8_t figure[]={0x2d,0x74};
 t7_figure_set(2);figure_rom_set_active(figure,sizeof figure);
 t7_io_write(0x3016,0x08); // Drive both figure CS and the optional LED.
 for(unsigned i=0;i<4;i++){t7_io_write(0x30b3,i?0:3);assert(!t7_io_read(0x30b6));}
 t7_io_write(0x30b3,0);assert(t7_io_read(0x30b6)==0x2d);
 t7_io_write(0x3016,0x18);
 assert(t7_ir_tx_take(out)==0&&!t7_ir_tx_pending()&&t7_ir_activity()==activity);
 assert(!memcmp(g_wram+0x200,snapshot,32));
 t7_figure_set(0);figure_rom_set_active(NULL,0);
 // Non-vacuity control: the *same* archived diagnostic hooks activate on
 // generated Tama-Go bank 3 only. No claim of protocol-level verification.
 memset(tamago,0xea,sizeof tamago);
 tamago[0x3ffc]=0;tamago[0x3ffd]=0xc0;
 // The boot helper is only used once per launch in regular play. Switch the
 // native resource explicitly here, never reuse a running retail guest.
 assert(pp_web_t7_open(tamago,sizeof tamago)&&!t7_is_friends());
 t7_set_rom_bank(3);assert(g_rom_bank_id==3);
 t7_ir_bridge_enable(1);t7_ir_bridge_rx(packet);
 noop_at(0x60c4,0x60c8);
 assert(t7_ir_activity()==activity+1&&!memcmp(g_wram+0x200,packet,32));
 noop_at(0x7926,0x7927);assert(t7_ir_tx_pending());t7_ir_tx_complete();
 g_wram[0x32]=g_wram[0x5b]=0xfe;g_wram[0x220]=2;g_wram[0x221]=0x5b;
 t7_io_write(0x3016,0x18);assert(t7_ir_tx_take(out)==32&&out[0]==2&&out[1]==0x5b);
 t7_ir_bridge_enable(0);
 puts("SYNTHETIC NEGATIVE TEST ONLY: archived Friends bypasses Tama-Go IR RX/trap/TX/LED in T7_LINK; independent generated figure SPI did not activate link; Tama-Go control demonstrates active exclusion. No Bump proof or unlock.");
 return 0;
}
