#ifdef NDEBUG
#error "Generated diagnostic requires active C assertions; compile with -UNDEBUG"
#endif
#include <assert.h>
/* Separate receiver lifecycle, only through actual native MMIO handlers.
 * No card write/program/erase and no internal NOR operation. */
int web_fixture_card_lifecycle_quiet(void){
 if(!ready||!cd)return 0;
 card_wr(0x7871,0x1000);
 return fixture_card_bus_idle();
}
int web_fixture_card_lifecycle_test(void){
 assert(ready&&cd&&!sm_card_in()&&fixture_card_bus_idle());
 const uint32_t baseline=web_fixture_card_revision(),nor_before=web_flash_revision();
 assert(web_fixture_card_mount(baseline));
 const uint32_t mounted=web_fixture_card_revision();
 card_wr(0x7871,0);
 for(unsigned i=0;i<19;i++)card_wr(0x7942,i==0?0x03:0);
 assert(card_reg(0x7943,0)==16&&(card_reg(0x7945,0)&8u));
 assert(!web_fixture_card_eject(mounted)&&web_fixture_card_revision()==mounted);
 assert(!web_fixture_card_rtc_snapshot()&&!web_fixture_card_rtc_install(4));
 // Native CS rising ends/cancels the transaction and explicitly clears FIFO.
 card_wr(0x7871,0x1000);
 assert(!cd->cnt&&!cd->n);
 card_wr(0x7871,0);assert(card_reg(0x7943,0)==0);
 card_wr(0x7942,0x06); // Write enable latch only, no write or erase.
 card_wr(0x7871,0x1000);
 assert((web_fixture_card_flags()&4)&&!web_fixture_card_eject(mounted));
 assert(web_fixture_card_revision()==mounted&&web_flash_revision()==nor_before&&!web_flash_phase());
 card_wr(0x7871,0);card_wr(0x7942,0x04);card_wr(0x7871,0x1000);
 uint32_t card_reads_writes[2];sm_card_stats(card_reads_writes);
 assert(card_reads_writes[0]>0&&card_reads_writes[1]==0);
 assert(!web_fixture_card_eject(baseline)&&web_fixture_card_eject(mounted));
 assert(!sm_card_in()&&fixture_card_bus_idle()&&web_flash_revision()==nor_before&&!web_flash_phase());
 return 1;
}
