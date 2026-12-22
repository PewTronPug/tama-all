/* Generated single endpoint using pinned upstream standard iD. No ROM,
 * guest instructions, copied firmware addresses or socket operations. */
#include "emu.h"
#include <string.h>
static Emu guest;
static Link wire;
static unsigned opened,state;
static uint64_t id_probe_now_us(void){return 0;} // local Link does not use wall time.
#include "id-ir-local-link.inc"
// These unreachable auto-link/logging functions fail closed if called by
// unsupported code. The fixture never selects network, logging, or PN512.
void link_ir_pc_sample(Emu *e){(void)e;__builtin_trap();}
uint64_t link_now_us(void){return id_probe_now_us();}
void link_close(Link *l){(void)l;__builtin_trap();}
void link_nfc_tx(Link *l,const uint8_t *p,int n){(void)l;(void)p;(void)n;__builtin_trap();}
int link_nfc_rx(Link *l,uint8_t *p,int n){(void)l;(void)p;(void)n;__builtin_trap();}
int link_auto_begin(Link *l,int port){(void)l;(void)port;__builtin_trap();}
int link_auto_poll(Link *l){(void)l;__builtin_trap();}
void link_reset(Link *l){memset(l,0,sizeof *l);l->npeers=2;}
static uint32_t address(unsigned off){return guest.dev.ir_base+off;}
static int status(unsigned mask){return (periph_read8(&guest,address(2))&mask)!=0;}
static unsigned waiting(unsigned side){return wire.tail[side]-wire.head[side];}
__attribute__((visibility("default"))) int id_ix_open(void){
 if(opened)return 0;
 const DeviceProfile *d=device_find("id");
 if(!d||d->rom_base!=0xc00000||d->rom_size!=0x400000||d->osc3_hz!=18432000||
    d->nfc_pn512||d->ir_gpio||d->ir_mode_flag)return 0;
 memset(&guest,0,sizeof guest);
 guest.dev=*d;guest.cmu.mclk_hz=d->osc3_hz;
 opened=1;state=0;return 1;
}
__attribute__((visibility("default"))) int id_ix_connect(void){
 if(!opened||state)return 0;
 link_reset(&wire);guest.link=&wire;guest.core_id=0;
 periph_write8(&guest,address(6),4);periph_write8(&guest,address(7),0);
 periph_write8(&guest,address(5),1);
 state=1;return 1;
}
__attribute__((visibility("default"))) int id_ix_send(unsigned byte){
 if(state!=1||byte>255||!status(2)||waiting(1)>=32)return 0;
 periph_write8(&guest,address(0),(uint8_t)byte);return 1;
}
__attribute__((visibility("default"))) int id_ix_take(void){
 if(state!=1||!status(2))return -1;
 return link_rx_at(&wire,1,0);
}
__attribute__((visibility("default"))) int id_ix_offer(unsigned byte){
 if(state!=1||byte>255||waiting(0)+(unsigned)status(1)>=32)return 0;
 link_tx(&wire,1,(uint8_t)byte);return 1;
}
__attribute__((visibility("default"))) int id_ix_read(void){
 return state==1&&status(1)?periph_read8(&guest,address(1)):-1;
}
__attribute__((visibility("default"))) int id_ix_advance(uint32_t delta){
 if(state!=1||!delta||delta>4096||guest.cycles+delta>10000000)return 0;
 guest.cycles+=delta;
 periph_tick(&guest,delta);
 guest.last_tick=guest.cycles;
 if(guest.ir_overruns){state=2;return 0;}
 return 1;
}
__attribute__((visibility("default"))) uint64_t id_ix_cycles(void){return guest.cycles;}
__attribute__((visibility("default"))) int id_ix_state(void){return opened?(int)state:3;}
__attribute__((visibility("default"))) int id_ix_disconnect(void){
 if(state!=1)return 0;
 unsigned pending=waiting(0)||waiting(1)||status(1)||!status(2);
 periph_write8(&guest,address(5),0);
 guest.link=0;link_reset(&wire);
 state=pending?2:0;
 return pending?2:1;
}
__attribute__((visibility("default"))) void id_ix_free(void){
 if(state==1)(void)id_ix_disconnect();
 guest.link=0;link_reset(&wire);opened=0;state=0;
}
