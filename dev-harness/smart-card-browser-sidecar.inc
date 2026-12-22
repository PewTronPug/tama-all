/* Generated removable-media diagnostic only; never takes a card dump and
 * never hands media back to the caller. Internal NOR is not a card. */
#include <stdbool.h>
static uint8_t fixture_card_media[0x20000];
static uint32_t fixture_slot_revision=1;
static uint8_t *fixture_card_page(uint32_t n){return n<32?fixture_card_media+n*0x1000u:NULL;}
static bool fixture_card_bus_idle(void){
 return ready&&cd&&!CARD_SEL()&&!cd->cnt&&!cd->n&&!cd->wel&&!nor_prog_on&&!nor_wel;
}
uint32_t web_fixture_card_revision(void){return ready?fixture_slot_revision:0;}
uint32_t web_fixture_card_flags(void){
 if(!ready||!cd)return 0;
 return (sm_card_in()?1u:0u)|(CARD_SEL()?2u:0u)|((cd->cnt||cd->n||cd->wel)?4u:0u)|
   ((nor_prog_on||nor_wel)?8u:0u);
}
int web_fixture_card_mount(uint32_t expected){
 if(expected!=fixture_slot_revision||fixture_slot_revision==UINT32_MAX||!fixture_card_bus_idle()||sm_card_in())return 0;
 memset(fixture_card_media,0xff,sizeof fixture_card_media);
 fixture_card_media[0]=0x7a; // generated host memory from this lab, not retail card bytes.
 sm_card_insert(fixture_card_page,sizeof fixture_card_media);fixture_slot_revision++;return 1;
}
int web_fixture_card_eject(uint32_t expected){
 if(expected!=fixture_slot_revision||fixture_slot_revision==UINT32_MAX||!fixture_card_bus_idle()||cd->page!=fixture_card_page)return 0;
 sm_card_insert(NULL,0);memset(fixture_card_media,0,sizeof fixture_card_media);fixture_slot_revision++;return 1;
}
uint32_t web_fixture_card_reads(void){return ready&&cd->page==fixture_card_page?cd->reads:0;}
uint32_t web_fixture_card_rtc_snapshot(void){
 return ready&&!sm_card_in()&&fixture_card_bus_idle()?web_rtc_snapshot():0;
}
uint32_t web_fixture_card_rtc_install(uint32_t len){
 return ready&&!sm_card_in()&&fixture_card_bus_idle()?web_rtc_install(len):0;
}
