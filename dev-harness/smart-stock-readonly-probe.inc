/* Only generated firmware + generated header-pattern media in this probe.
 * No stock firmware or real card usage record is supplied. */
#include <assert.h>
#ifdef NDEBUG
#error Native stock-sidecar diagnostic assertions must be active
#endif
static uint8_t stock_ro_byte(uint8_t value){
 card_wr(0x7942,value);
 if(lab_card_readonly_fault)return 0;
 assert(card_reg(0x7943,0)==1);return (uint8_t)card_reg(0x7944,0);
}
static void stock_ro_read(uint8_t cmd,uint8_t first){
 card_wr(0x7871,0);stock_ro_byte(cmd);stock_ro_byte(0);stock_ro_byte(0);stock_ro_byte(0);if(cmd==0x13)stock_ro_byte(0);
 assert(stock_ro_byte(0)==first);card_wr(0x7871,0x1000);
}
int web_stock_readonly_probe(uint32_t size,uint32_t fault){
 if(ready||fault>2||!(size==0x20000||size==0x100000||size==0x200000))return 0;
 uint8_t *firmware=web_reserve();if(!firmware)return 0;memset(firmware,0,SMART_SIZE);memcpy(firmware,"GP-SPIF-HEADER--",16);firmware[0x7d]=0x90;
 assert(web_open(SMART_SIZE));card_wr(0x7871,0x1000);
 uint8_t *media=web_stock_card_media();assert(media);memset(media,0xa5,size);
 static const char header[]="BANDAINTPD_0_0_0TAMASUMA_TIM0000";memcpy(media+0x10,header,sizeof header-1);
 const uint32_t rev=web_stock_card_revision(),nor=web_flash_revision();
 assert(!web_stock_card_mount(rev+1,size));assert(web_stock_card_mount(rev,size));assert(!web_stock_card_media());assert(!web_stock_card_mount(web_stock_card_revision(),size));
 stock_ro_read(0x03,0xa5);stock_ro_read(0x13,0xa5);
 card_wr(0x7871,0);stock_ro_byte(0x9f);assert(stock_ro_byte(0)==0xc8&&stock_ro_byte(0)==0x40);
 unsigned capacity=size==0x20000?17:size==0x100000?20:21;assert(stock_ro_byte(0)==capacity);card_wr(0x7871,0x1000);
 assert(web_stock_card_reads()==2&&web_stock_card_writes()==0&&!web_stock_card_rtc_snapshot()&&!web_stock_card_nor_snapshot());
 if(fault){
  card_wr(0x7871,0);
  if(fault==1){stock_ro_byte(0x06);assert(web_stock_card_fault()==0x106&&!cd->wel);}
  else {for(unsigned i=0;i<17;i++)card_wr(0x7942,i==0?0x05:0);assert(web_stock_card_fault()==0x200);}
  assert(!web_stock_card_run(100)&&!web_stock_card_eject(web_stock_card_revision()));
  assert(!web_stock_card_rtc_snapshot()&&!web_stock_card_nor_snapshot()&&!web_stock_card_writes());
  assert(media[0]==0xa5&&memcmp(media+0x10,header,sizeof header-1)==0&&web_flash_revision()==nor);
 }else{
  assert(web_stock_card_eject(web_stock_card_revision())&&!sm_card_in());
  assert(!web_stock_card_mount(web_stock_card_revision(),size)&&!web_stock_card_media());
  assert(web_stock_card_rtc_snapshot()>0&&web_stock_card_nor_snapshot()!=0&&web_flash_revision()==nor);
 }
 web_stock_card_discard();return 1;
}
