/* Private generated-only attachment at the independently documented P's
   native byte pipe and select line. Not a production guest or retail media. */
#ifdef PIERCE_GENERATED_MUTABLE
#include "ps-pierce-mutable-fixture.c"
#else
#include "ps-pierce-spi-fixture.c"
#endif
#define LAB_PIERCE_SELECT 0x30038cu
#define LAB_PIERCE_TX 0x301704u
static struct {Emu *guest;bool selected,discard;} lab_pierce;
static bool lab_pierce_attach(Emu *e,unsigned model){
 if(!e||model!=13||lab_pierce.guest||lab_pierce.discard||!(e->ioram[LAB_PIERCE_SELECT-e->dev.io_base]&0x10u))return false;
 if(!pierce_power(1))return false;lab_pierce.guest=e;return true;
}
static void lab_pierce_select(Emu *e,uint32_t a,uint8_t value){
 if(!e||e!=lab_pierce.guest||a!=LAB_PIERCE_SELECT||lab_pierce.discard)return;
 const bool selected=!(value&0x10u);if(selected==lab_pierce.selected)return;
 lab_pierce.selected=selected;if(!pierce_select(selected))lab_pierce.discard=true;
}
static bool lab_pierce_write(Emu *e,uint32_t a,uint32_t v){
 if(!e||e!=lab_pierce.guest||a!=LAB_PIERCE_TX||!lab_pierce.selected)return false;
 if(lab_pierce.discard)return true;
 uint8_t result=0;for(int i=7;i>=0;i--){int bit=pierce_clock((v>>i)&1);result=(uint8_t)((result<<1)|(bit<0?1:bit));}
 ioram_w32(e,a,v);ioram_w32(e,SIO_RX,result);
 if(pierce_status()==3)lab_pierce.discard=true;
 return true;
}
static bool lab_pierce_detach(Emu *e){
 if(!e||e!=lab_pierce.guest)return false;
 if(lab_pierce.selected||pierce_status()==3)lab_pierce.discard=true;
#ifdef PIERCE_GENERATED_MUTABLE
 if(pierce_busy())lab_pierce.discard=true;
#endif
 pierce_power(0);lab_pierce.guest=NULL;lab_pierce.selected=false;return !lab_pierce.discard;
}
