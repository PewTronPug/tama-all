/* Generated companion test-only exports. Never in the pinned browser binary. */
#ifdef NDEBUG
#error "Generated diagnostic requires active C assertions; compile with -UNDEBUG"
#endif
#include <assert.h>
int web_fixture_card_generated_test(void){
 assert(ready&&cd&&!sm_card_in());
 const uint32_t start=web_fixture_card_revision(),nor_before=web_flash_revision();
 card_wr(0x7871,0x1000); // original native CS deassertion at a safe boundary
 assert(web_fixture_card_mount(start));
 const uint32_t inserted=web_fixture_card_revision();
 assert(inserted!=start&&sm_card_in()&&!web_fixture_card_rtc_snapshot());
 assert(!web_fixture_card_mount(inserted)&&!web_fixture_card_eject(start));
 card_wr(0x7871,0);
 assert(!web_fixture_card_eject(inserted));
 card_tx(0x03);card_tx(0u);card_tx(0u);card_tx(0u);card_tx(0u);
 for(unsigned i=0;i<4;i++)(void)card_reg(0x7944,0);
 assert(card_reg(0x7944,0)==0x7a&&web_fixture_card_reads()==1);
 card_wr(0x7871,0x1000);
 assert(web_fixture_card_eject(inserted)&&!sm_card_in());
 assert(web_fixture_card_reads()==0&&web_flash_revision()==nor_before&&!web_flash_phase());
 assert(web_fixture_card_rtc_snapshot()!=0);
 return 0;
}
