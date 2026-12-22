#ifdef NDEBUG
#error "Generated diagnostic requires active C assertions; compile with -UNDEBUG"
#endif
#include <assert.h>
#include <stdio.h>
#include <stdlib.h>
#include "tc_all.c"

static uint8_t sample(Emu *e,uint64_t at){e->cycles=at;return periph_read8(e,0x300380);}
int main(void){
 Emu *plus=calloc(1,sizeof *plus),*other=calloc(1,sizeof *other);
 assert(plus&&other);
 tc_profile_plus_color(&plus->dev);tc_profile_idl(&other->dev);
 assert(plus_gpio_lab_profile(plus)&&!plus_gpio_lab_profile(other));
 const PlusGpioEdge ok[]={{105,false},{109,true},{113,false},{120,true}};
 const PlusGpioEdge stale[]={{100,false},{108,true}};
 const PlusGpioEdge reversed[]={{107,false},{106,true}};
 const PlusGpioEdge duplicate[]={{107,false},{107,true}};
 const PlusGpioEdge TooFar[]={{101,false},{1000101,true}};
 const PlusGpioEdge BadLevels[]={{101,true},{108,true}};
 plus->cycles=other->cycles=100;
 assert(!plus_gpio_lab_schedule(other,5,ok,4));
 other->dev.ir_gpio=true;other->dev.ir_gpio_rx_bit=5;assert(!plus_gpio_lab_schedule(other,5,ok,4)); // forged mode bits, wrong profile
 other->dev.nfc_pn512=true;assert(!plus_gpio_lab_schedule(other,5,ok,4));
 assert(!plus_gpio_lab_schedule(plus,4,ok,4));
 assert(!plus_gpio_lab_schedule(plus,5,NULL,4));
 assert(!plus_gpio_lab_schedule(plus,5,ok,1)&&!plus_gpio_lab_schedule(plus,5,ok,34));
 assert(!plus_gpio_lab_schedule(plus,5,stale,2)&&!plus_gpio_lab_schedule(plus,5,reversed,2));
 assert(!plus_gpio_lab_schedule(plus,5,duplicate,2)&&!plus_gpio_lab_schedule(plus,5,TooFar,2));
 assert(!plus_gpio_lab_schedule(plus,5,BadLevels,2));
 assert(plus_gpio_lab_schedule(plus,5,ok,4)&&!plus_gpio_lab_schedule(plus,5,ok,4));
 plus->btn_mask=5;plus->dev.debug_strap_high=false;
 const uint8_t hi=sample(plus,104),low=hi&~0x20;
 assert(hi==0x62&&low==0x42);
 const uint8_t otherHi=sample(other,104);
 assert(sample(plus,105)==low&&sample(plus,108)==low&&sample(other,108)==otherHi);
 assert(sample(plus,109)==hi&&sample(plus,112)==hi&&sample(plus,113)==low);
 plus->btn_mask=2;plus->dev.debug_strap_high=true;
 assert(sample(plus,119)==0x05&&sample(plus,120)==0x25&&sample(plus,121)==0x25);
 assert(!(plus->ioram[IR_STAT-plus->dev.io_base]&1)&&!(other->ioram[IR_STAT-other->dev.io_base]&1));
 plus->cycles=100;
 assert(plus_gpio_lab_schedule(plus,5,ok,4)&&sample(plus,113)==0x05);
 assert(sample(plus,108)==0x25); // stale cycle domain resets fixture to idle
 plus->cycles=100;
 assert(plus_gpio_lab_schedule(plus,5,ok,4)&&sample(plus,105)==0x05);
 plus_gpio_lab_clear();assert(sample(plus,106)==0x25);
 free(plus);free(other);
 puts("SYNTHETIC TEST ONLY: archived Plus Color GPIO boundaries, idle-high teardown, preserved buttons/strap, rejected wrong profile/bit/schedule. No UART, NFC, stock or IR packet proof.");
 return 0;
}
