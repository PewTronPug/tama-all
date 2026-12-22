/* Extra test exports in generated software probe only. */
#ifdef NDEBUG
#error "Generated diagnostic requires active C assertions; compile with -UNDEBUG"
#endif
#include <assert.h>
EX void plus_fixture_prepare(void){periph_rtc_set(m,1700000000u);}
EX int plus_fixture_run(void){
 const uint64_t baseline=m->cycles;
 plus_edge_cycles[0]=baseline+2;plus_edge_cycles[1]=baseline+8;
 assert(plus_gpio_schedule(2)&&plus_gpio_state()==1&&!plus_gpio_save());
 const uint8_t idle=periph_read8(m,0x300380);
 m->cycles=baseline+2;assert(periph_read8(m,0x300380)==(idle&~0x20)&&plus_gpio_observed()==1);
 m->cycles=baseline+7;assert(!(periph_read8(m,0x300380)&0x20));
 m->cycles=baseline+8;assert(periph_read8(m,0x300380)==idle&&plus_gpio_observed()==2&&!plus_gpio_state());
 plus_edge_cycles[0]=baseline+10;plus_edge_cycles[1]=baseline+12;
 assert(plus_gpio_schedule(2));
 m->cycles=baseline+13;assert(periph_read8(m,0x300380)==idle&&plus_gpio_state()==2&&!plus_gpio_save());
 return 0;
}
