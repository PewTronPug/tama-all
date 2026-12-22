/* Isolated original standard-iD CPU/IR receiver. No filesystem, DLC writer,
 * raw external checkpoint format, NFC, network, or public game integration. */
#include "emu.h"
#include <string.h>
static Emu guest, snapshot;
static Link wire;
static uint8_t nor[0x400000];
static uint32_t lcd[PANEL_W*PANEL_H];
static unsigned opened,state,keys,restored,offered,consumed,drained;
static uint64_t rx0,drop0,over0;
static uint64_t id_probe_now_us(void){return 0;}
#include "id-ir-local-link.inc"
void link_ir_pc_sample(Emu *e){(void)e;__builtin_trap();}
uint64_t link_now_us(void){return 0;}
void link_close(Link *l){(void)l;__builtin_trap();}
void link_nfc_tx(Link *l,const uint8_t *p,int n){(void)l;(void)p;(void)n;__builtin_trap();}
int link_nfc_rx(Link *l,uint8_t *p,int n){(void)l;(void)p;(void)n;__builtin_trap();}
int link_auto_begin(Link *l,int port){(void)l;(void)port;__builtin_trap();}
int link_auto_poll(Link *l){(void)l;__builtin_trap();}
void link_reset(Link *l){memset(l,0,sizeof *l);l->npeers=2;}
static unsigned waiting(unsigned side){return wire.tail[side]-wire.head[side];}
static unsigned status(void){return guest.ioram[guest.dev.ir_base+2-guest.dev.io_base];}
static bool quiet(void){return !(status()&0x01u)&&guest.cycles>=guest.ir_tx_ready_at&&!guest.flash_state&&!guest.flash_busy&&!guest.flash_autoselect&&!keys&&!guest.btn_mask;}
/* Called from the exact original IR_RXDATA read before it clears ready. */
void id_stock_observed_rx_read(Emu *e){if(state==1&&e==&guest&&(status()&1u))consumed++;}
static void fault(void){state=2;guest.link=NULL;link_reset(&wire);}
static bool healthy(void){if(state!=1)return state==0;if(wire.overflows||guest.ir_overruns!=over0||guest.ir_rx_dropped_idle!=drop0||consumed>offered||guest.ir_rx_symbols-rx0>offered){fault();return false;}return true;}
#define EX __attribute__((visibility("default")))
EX uint8_t *id_stock_rom(void){return nor;}
EX int id_stock_open(void){
 if(opened)return 0;
 const DeviceProfile *d=device_find("id");
 if(!d||!device_check(d,stderr)||d->rom_base!=0xc00000||d->rom_size!=sizeof nor||d->osc3_hz!=18432000||d->nfc_pn512||d->ir_gpio||d->ir_mode_flag)return 0;
 memset(&guest,0,sizeof guest);guest.dev=*d;guest.rom=nor;guest.cmu.osc3_hz=d->osc3_hz;cpu_reset(&guest);opened=1;return 1;
}
EX int id_stock_tick(unsigned amount){
 if(!opened||state==2||!amount||amount>200000||guest.cycles>UINT64_MAX-amount||guest.stopped)return 0;
 uint64_t target=guest.cycles+amount;
 while(guest.cycles<target&&!guest.stopped){
  uint64_t prev=guest.cycles;cpu_step(&guest);if(guest.cycles<=prev){fault();return 0;}
  if(guest.cycles-guest.last_tick>=256){periph_tick(&guest,(uint32_t)(guest.cycles-guest.last_tick));guest.last_tick=guest.cycles;periph_buttons(&guest,keys);}
  if(!healthy())return 0;
 }
 if(guest.stopped){fault();return 0;}return 1;
}
EX int id_stock_keys(unsigned mask){if(!opened||state==2||mask>7)return 0;keys=mask;return 1;}
EX uint64_t id_stock_cycles(void){return guest.cycles;}
EX uint32_t *id_stock_frame(void){int w,h;lcd_render(&guest,lcd,&w,&h);return lcd;}
EX unsigned id_stock_state(void){return state;}
EX unsigned id_stock_consumed(void){return consumed;}
EX unsigned id_stock_offered(void){return offered;}
EX unsigned id_stock_drained(void){return drained;}
EX unsigned id_stock_waiting(void){return waiting(0);}
EX int id_stock_attach(void){if(!opened||state||!quiet())return 0;link_reset(&wire);guest.link=&wire;guest.core_id=0;offered=consumed=drained=0;rx0=guest.ir_rx_symbols;drop0=guest.ir_rx_dropped_idle;over0=guest.ir_overruns;state=1;return 1;}
EX int id_stock_offer(unsigned byte){
 if(state!=1||byte>255||waiting(0)>=32||offered>=262144)return 0;
 link_tx(&wire,1,(uint8_t)byte);offered++;return healthy();
}
EX int id_stock_take(void){
 if(state!=1||guest.cycles<guest.ir_tx_ready_at)return -1;
 int b=link_rx_at(&wire,1,0);if(b>=0)drained++;return b;
}
EX int id_stock_finish(void){
 if(state!=1||!healthy())return 0;
 if(!quiet()||waiting(0)||waiting(1)||consumed!=offered||guest.ir_rx_symbols-rx0!=offered||wire.bytes_ab!=drained){fault();return 0;}
 guest.link=NULL;link_reset(&wire);state=0;return 1;
}
EX unsigned id_stock_state_size(void){return sizeof snapshot;}
EX Emu *id_stock_state_bytes(void){return &snapshot;}
EX int id_stock_capture(void){
 if(!opened||state||!quiet()||guest.stopped)return 0;
 snapshot=guest;memset(&snapshot.dev,0,sizeof snapshot.dev);snapshot.rom=NULL;snapshot.link=NULL;snapshot.nfc_peer=NULL;snapshot.nfc_vpeer=NULL;snapshot.tracef=NULL;snapshot.lcd.logf=NULL;
 memset(&snapshot.auto_link_storage,0,sizeof snapshot.auto_link_storage);memset(snapshot.pc_hook_name,0,sizeof snapshot.pc_hook_name);return 1;
}
/* JS alone admits opaque in-process handles from the same exact native build.
 * No user-controlled native state bytes and no raw checkpoint import. */
EX int id_stock_restore(void){
 if(!opened||state||restored||guest.cycles)return 0;
 DeviceProfile dev=guest.dev;guest=snapshot;guest.dev=dev;guest.rom=nor;guest.link=NULL;guest.nfc_peer=NULL;guest.nfc_vpeer=NULL;guest.tracef=NULL;guest.lcd.logf=NULL;keys=0;restored=1;
 if(guest.stopped||!quiet()){fault();return 0;}return 1;
}
#ifdef ID_STOCK_GENERATED_TEST
#ifdef NDEBUG
#error "Assertions required"
#endif
#include <assert.h>
EX int id_stock_probe(void){
 assert(opened&&id_stock_attach());
 periph_write8(&guest,guest.dev.ir_base+6,4);periph_write8(&guest,guest.dev.ir_base+7,0);periph_write8(&guest,guest.dev.ir_base+5,1);
 assert(id_stock_offer(19));guest.cycles+=1600;periph_tick(&guest,1600);guest.last_tick=guest.cycles;
 assert(guest.ir_rx_symbols-rx0==1&&consumed==0);assert(periph_read8(&guest,guest.dev.ir_base+1)==19&&consumed==1);
 assert(id_stock_finish()&&id_stock_capture());
 assert(id_stock_attach()&&id_stock_offer(20));assert(!id_stock_finish()&&state==2&&!id_stock_capture());
 return 1;
}
#endif
