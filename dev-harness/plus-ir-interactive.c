/* Generated-only original upstream Plus Color GPIO IR fixture. */
#include "emu.h"
#include <string.h>
#define GPIO 0x300380u
#define TX 8u
static Emu guest;
static Link wire;
static unsigned opened,state;
static uint64_t id_probe_now_us(void){return 0;}
#include "id-ir-local-link.inc"
void link_ir_pc_sample(Emu *e){(void)e;__builtin_trap();}
uint64_t link_now_us(void){return id_probe_now_us();}
void link_close(Link *l){(void)l;__builtin_trap();}
void link_nfc_tx(Link *l,const uint8_t *p,int n){(void)l;(void)p;(void)n;__builtin_trap();}
int link_nfc_rx(Link *l,uint8_t *p,int n){(void)l;(void)p;(void)n;__builtin_trap();}
int link_auto_begin(Link *l,int port){(void)l;(void)port;__builtin_trap();}
int link_auto_poll(Link *l){(void)l;__builtin_trap();}
void link_reset(Link *l){memset(l,0,sizeof *l);l->npeers=2;}
static unsigned waiting(unsigned side){return wire.tail[side]-wire.head[side];}
static void clear_gpio(void){
 guest.irg_port_latch=0;
 guest.irg_tx_burst=0;
 guest.irg_tx_start=guest.irg_tx_last_edge=guest.irg_tx_prev_end=0;
 guest.irg_evt_n=guest.irg_rx_have=guest.irg_rx_marking=0;
 memset(guest.irg_evt,0,sizeof guest.irg_evt);
 guest.irg_rx_gap_us=guest.irg_rx_mark_us=0;
 guest.irg_rx_start=guest.irg_rx_until=guest.irg_v_end=0;
}
__attribute__((visibility("default"))) int plus_ix_open(void){
 if(opened)return 0;
 const DeviceProfile *d=device_find("plus-color");
 if(!d||d->rom_base!=0xc00000||d->rom_size!=0x400000||d->osc3_hz!=20000000||
    d->nfc_pn512||!d->ir_gpio||d->ir_gpio_tx_bit!=3||d->ir_gpio_rx_bit!=5||!d->debug_strap_high)return 0;
 memset(&guest,0,sizeof guest);guest.dev=*d;guest.cmu.mclk_hz=d->osc3_hz;
 opened=1;state=0;return 1;
}
__attribute__((visibility("default"))) int plus_ix_connect(void){
 if(!opened||state)return 0;
 clear_gpio();link_reset(&wire);guest.link=&wire;guest.core_id=0;state=1;return 1;
}
__attribute__((visibility("default"))) int plus_ix_write(unsigned high){
 if(state!=1||high>1||waiting(1)>28||(!!(guest.irg_port_latch&TX)==!!high))return 0;
 periph_write8(&guest,GPIO,(uint8_t)((guest.irg_port_latch&~TX)|(high?TX:0)));
 return 1;
}
__attribute__((visibility("default"))) int64_t plus_ix_take(void){
 if(state!=1||waiting(1)<4)return -1;
 uint32_t word=0;
 for(unsigned n=0;n<4;n++)word|=(uint32_t)link_rx_at(&wire,1,0)<<(8*n);
 return (int64_t)word;
}
__attribute__((visibility("default"))) int plus_ix_offer(uint32_t word){
 if(state!=1||!(word>>16)||waiting(0)>28)return 0;
 for(unsigned n=0;n<4;n++)link_tx(&wire,1,(uint8_t)(word>>(8*n)));
 return 1;
}
__attribute__((visibility("default"))) int plus_ix_read(void){return state==1?periph_read8(&guest,GPIO):-1;}
__attribute__((visibility("default"))) int plus_ix_advance(uint32_t delta){
 if(state!=1||!delta||delta>4096||guest.cycles+delta>10000000)return 0;
 guest.cycles+=delta;periph_tick(&guest,delta);guest.last_tick=guest.cycles;return 1;
}
__attribute__((visibility("default"))) uint64_t plus_ix_cycles(void){return guest.cycles;}
__attribute__((visibility("default"))) int plus_ix_state(void){return opened?(int)state:3;}
__attribute__((visibility("default"))) int plus_ix_disconnect(void){
 if(state!=1)return 0;
 unsigned pending=waiting(0)||waiting(1)||guest.irg_tx_burst||guest.irg_rx_have||guest.irg_evt_n;
 guest.link=0;link_reset(&wire);clear_gpio();state=pending?2:0;
 return pending?2:1;
}
__attribute__((visibility("default"))) void plus_ix_free(void){
 if(state==1)(void)plus_ix_disconnect();
 guest.link=0;link_reset(&wire);clear_gpio();opened=0;state=0;
}
