/* Generated two original PN512 RF endpoints. No ROM, guest execution,
 * app payload, real RF hardware, or socket operations. */
#include "emu.h"
#include <string.h>
static Emu a,b;
static uint64_t id_probe_now_us(void){return 0;} // local Link does not use wall time.
#include "id-ir-local-link.inc"
// Network and external phone target paths trap; only native peer RF is exercised.
void link_ir_pc_sample(Emu *e){(void)e;__builtin_trap();}
uint64_t link_now_us(void){return id_probe_now_us();}
void link_close(Link *l){(void)l;__builtin_trap();}
void link_nfc_tx(Link *l,const uint8_t *p,int n){(void)l;(void)p;(void)n;__builtin_trap();}
int link_nfc_rx(Link *l,uint8_t *p,int n){(void)l;(void)p;(void)n;__builtin_trap();}
int link_auto_begin(Link *l,int port){(void)l;(void)port;__builtin_trap();}
int link_auto_poll(Link *l){(void)l;__builtin_trap();}
void link_reset(Link *l){memset(l,0,sizeof *l);l->npeers=2;}
#include <assert.h>
#ifdef NDEBUG
#error Native RF fixture requires active assertions
#endif
void nfcpeer_rf_in(Emu *e,const uint8_t *p,int n){(void)e;(void)p;(void)n;__builtin_trap();}
void nfcpeer_tick(Emu *e){(void)e;__builtin_trap();}
static uint8_t host_reply(Emu *e){
 assert(e->nfc.txq_w-e->nfc.txq_r==1);
 return e->nfc.txq[e->nfc.txq_r++%PN512_TXQ_N];
}
static void wr(Emu *e,uint8_t addr,uint8_t value){
 pn512_host_byte(e,addr);pn512_host_byte(e,value);assert(host_reply(e)==addr);
}
static uint8_t rd(Emu *e,uint8_t addr){pn512_host_byte(e,0x80|addr);return host_reply(e);}
static void tick(Emu *e,uint64_t delta){e->cycles+=delta;pn512_ca_tick(e);}
static void init(Emu *e,const DeviceProfile *d,unsigned side){
 memset(e,0,sizeof *e);e->dev=*d;e->cmu.mclk_hz=d->osc3_hz;e->core_id=side;pn512_power_on(e);
 assert(rd(e,0x37)==0x82);
}
static void receive(Emu *e){wr(e,0x01,0x08);}
static void tx3(Emu *e,uint8_t x,uint8_t y,uint8_t z){wr(e,0x09,x);wr(e,0x09,y);wr(e,0x09,z);wr(e,0x01,0x04);}
static void exact_rx(Emu *e){
 assert(rd(e,0x0a)==0);assert(!(rd(e,0x04)&0x20));
 tick(e,0);assert(rd(e,0x0a)==1);assert(!(rd(e,0x04)&0x20));
 assert(rd(e,0x09)==0);
 tick(e,1131);assert(rd(e,0x0a)==0);
 tick(e,1);assert(rd(e,0x0a)==1);assert(rd(e,0x09)==0x31);
 tick(e,1132);assert(rd(e,0x0a)==1);assert(rd(e,0x09)==0xfe);
 tick(e,1132);assert(rd(e,0x0a)==1);assert(rd(e,0x09)==0x8b);assert(!(rd(e,0x04)&0x20));
 tick(e,1132);assert(rd(e,0x0a)==1);assert(rd(e,0x09)==0xb1);assert(rd(e,0x04)&0x20);assert(rd(e,0x0a)==0);
}
__attribute__((visibility("default"))) unsigned nfc_rf_fixture(unsigned model){
 const DeviceProfile *d=device_find(model==1?"4u-plain":model==2?"4u":"invalid");
 if(!d||!(model==1||model==2)||!d->nfc_pn512||d->osc3_hz!=30000000.0)return 0;
 init(&a,d,0);init(&b,d,1);a.nfc_peer=&b;b.nfc_peer=&a;
 // Armed RX, exact native peer air stream and CRC at original 212k rate.
 receive(&b);tx3(&a,0,0x31,0xfe);assert(a.nfc.rf_sent==1&&b.nfc.rf_rcvd==1);assert(rd(&a,0x04)&0x40);
 assert((b.ioram[0x3002A9-b.dev.io_base]&0x10)!=0);exact_rx(&b);
 // Return direction is independent; RX must be armed anew.
 receive(&a);tx3(&b,0,0x31,0xfe);assert(b.nfc.rf_sent==1&&a.nfc.rf_rcvd==1);exact_rx(&a);
 // Unarmed receive must drop, not silently deliver or merge.
 tx3(&a,0,0x31,0xfe);assert(b.nfc.rf_dropped==1&&b.nfc.rf_rcvd==1);
 // FIFO busy also drops exact whole second frame; previous bytes remain.
 wr(&b,0x0a,0x80);wr(&b,0x04,0x7f);receive(&b);tx3(&a,0,0x31,0xfe);
 tick(&b,0);assert(rd(&b,0x0a)==1);receive(&b);tx3(&a,0x12,0x34,0x56);
 assert(b.nfc.rf_dropped==2&&b.nfc.rf_rcvd==2);assert(rd(&b,0x09)==0);
 // Explicit soft reset clears pending receive; no leftover can be delivered.
 wr(&b,0x01,0x0f);tick(&b,100000);assert(rd(&b,0x0a)==0);
 assert(!b.nfc.rx_wait&&b.nfc.air_n==0&&b.nfc.air_r==0);
 a.nfc_peer=0;b.nfc_peer=0;
 return model;
}
