/* Generated actual upstream standard iD peripheral, no game firmware. */
#include "emu.h"
#include <assert.h>
#include <stdlib.h>
#include <stdio.h>

static void advance(Emu *e,Link *link,uint32_t cycles,uint64_t now){
  e->cycles+=cycles;link_test_now(link,now);periph_tick(e,cycles);
}
int main(void){
 const DeviceProfile *d=device_find("id"),*m=device_find("id-melody"),*other=device_find("idl");
 assert(d&&m&&other&&device_check(d,stderr));
 assert(d->rom_base==0x00c00000&&d->rom_size==0x00400000&&d->osc3_hz==18432000);
 assert(!d->nfc_pn512&&!d->ir_mode_flag&&!d->ir_gpio&&d->ir_ctx_ptr==0x000842bc);
 assert(m->ir_ctx_ptr!=d->ir_ctx_ptr&&other->rom_base!=d->rom_base);
 Emu *e=calloc(1,sizeof *e);Link *l=calloc(1,sizeof *l);assert(e&&l);
 e->dev=*d;e->cmu.mclk_hz=d->osc3_hz;e->link=l;e->core_id=0;
 link_reset(l);l->net=1;
 const uint32_t ir=d->ir_base;
 assert(!periph_ir_session_state(e));
 periph_write8(e,ir+6,4);periph_write8(e,ir+7,0); // named native test baud; not stock capture.
 periph_write8(e,ir+5,1);
 link_test_now(l,1000);link_test_inject(l,11,0x12,1000,87);link_test_release(l);
 advance(e,l,1599,1086);assert(!(periph_read8(e,ir+2)&1));
 advance(e,l,1,1200);assert(periph_read8(e,ir+2)&1);assert(periph_read8(e,ir+1)==0x12);
 assert(!periph_ir_session_state(e)); // incoming traffic bootstraps before a session exists
 link_test_now(l,1300);link_test_inject(l,11,0x34,1300,87);link_test_release(l);
 advance(e,l,1600,1400);assert(periph_read8(e,ir+2)&1);assert(periph_read8(e,ir+1)==0x34);
 periph_write8(e,ir,0x57); // Original UART TX has a native finite time.
 assert(!(periph_read8(e,ir+2)&2));
 advance(e,l,1599,1486);assert(!(periph_read8(e,ir+2)&2));
 advance(e,l,1,1487);assert(periph_read8(e,ir+2)&2);
 assert(!link_collisions(l));
 free(l);free(e);
 puts("SYNTHETIC ORIGINAL iD: pinned upstream native distinct 4 MiB legacy IR profile, exact armed pre-session byte receipt and paced TX; no retail protocol/stock.");
}
