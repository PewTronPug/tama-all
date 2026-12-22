/* Authorized disposable stock read-only diagnostic. Original native SPI is
 * preserved for reads; any other command irreversibly quarantines the guest.
 * No physical card replacement, usage write, or normal shelf state. */
#include <stdbool.h>
static uint8_t stock_card_media[0x200000];
static uint32_t stock_card_len,stock_slot_revision=1;
static bool stock_ever_mounted;
static uint8_t *stock_card_page(uint32_t n){return n<stock_card_len/0x1000u?stock_card_media+n*0x1000u:NULL;}
static bool stock_card_idle(void){
 return !lab_card_readonly_fault&&ready&&cd&&!CARD_SEL()&&!cd->cnt&&!cd->n&&!cd->wel&&!nor_prog_on&&!nor_wel;
}
uint8_t *web_stock_card_media(void){return !stock_ever_mounted&&ready&&!sm_card_in()&&!lab_card_readonly_fault?stock_card_media:NULL;}
uint32_t web_stock_card_revision(void){return ready?stock_slot_revision:0;}
uint32_t web_stock_card_flags(void){
 if(!ready||!cd)return 0;
 return (sm_card_in()?1u:0u)|(CARD_SEL()?2u:0u)|((cd->cnt||cd->n||cd->wel)?4u:0u)|
 ((nor_prog_on||nor_wel)?8u:0u)|(lab_card_readonly_fault?16u:0u);
}
int web_stock_card_mount(uint32_t expected,uint32_t size){
 static const char header[]="BANDAINTPD_0_0_0TAMASUMA_TIM0000";
 if(stock_ever_mounted||expected!=stock_slot_revision||stock_slot_revision==UINT32_MAX||!stock_card_idle()||sm_card_in()||
    !(size==0x20000||size==0x100000||size==0x200000)||memcmp(stock_card_media+0x10,header,sizeof header-1))return 0;
 stock_card_len=size;stock_ever_mounted=true;
 sm_card_insert(stock_card_page,size);stock_slot_revision++;return 1;
}
int web_stock_card_eject(uint32_t expected){
 if(expected!=stock_slot_revision||stock_slot_revision==UINT32_MAX||!stock_card_idle()||cd->page!=stock_card_page||cd->writes)return 0;
 sm_card_insert(NULL,0);memset(stock_card_media,0,sizeof stock_card_media);stock_card_len=0;stock_slot_revision++;return 1;
}
uint32_t web_stock_card_reads(void){return ready&&cd&&cd->page==stock_card_page?cd->reads:0;}
uint32_t web_stock_card_fault(void){return lab_card_readonly_fault==1?0x100u|lab_card_fault_opcode:lab_card_readonly_fault==2?0x200u:0;}
uint32_t web_stock_card_writes(void){return ready&&cd&&cd->page==stock_card_page?cd->writes:0;}
int web_stock_card_run(uint32_t us){
 if(lab_card_readonly_fault||!ready)return 0;
 return web_run(us)&&!lab_card_readonly_fault;
}
void web_stock_card_keys(uint32_t mask){if(ready&&!lab_card_readonly_fault)web_keys(mask);}
uint32_t web_stock_card_rtc_snapshot(void){return stock_card_idle()&&!sm_card_in()?web_rtc_snapshot():0;}
uintptr_t web_stock_card_nor_snapshot(void){return stock_card_idle()&&!sm_card_in()?web_flash_snapshot():0;}
void web_stock_card_discard(void){
 if(ready&&cd&&sm_card_in())sm_card_insert(NULL,0);
 memset(stock_card_media,0,sizeof stock_card_media);stock_card_len=0;
 stock_ever_mounted=true;lab_card_readonly_fault=1;web_close();
}
