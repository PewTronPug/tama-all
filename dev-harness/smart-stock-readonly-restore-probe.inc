/* This generated ABI cannot open an arbitrary image. Only fixed generated
 * firmware and media, with original card SPI handlers and actual RTC state. */
#include <assert.h>
#ifdef NDEBUG
#error Native detached checkpoint probe assertions must be active
#endif
static int gen_open(void){
 if(ready)return 0;uint8_t *firmware=web_reserve();if(!firmware)return 0;
 memset(firmware,0,SMART_SIZE);memcpy(firmware,"GP-SPIF-HEADER--",16);firmware[0x7d]=0x90;
 return web_open(SMART_SIZE);
}
static uint8_t gen_card_byte(uint8_t b){card_wr(0x7942,b);assert(card_reg(0x7943,0)==1);return (uint8_t)card_reg(0x7944,0);}
int web_stock_restore_probe_prepare(uint32_t after){
 if(after>1||!gen_open())return 0;
 card_wr(0x7871,0x1000);assert(stock_card_idle());
 if(after){
  uint8_t *media=web_stock_card_media();assert(media);memset(media,0xa5,0x20000);
  static const char header[]="BANDAINTPD_0_0_0TAMASUMA_TIM0000";memcpy(media+0x10,header,sizeof header-1);
  assert(web_stock_card_mount(web_stock_card_revision(),0x20000));
  card_wr(0x7871,0);gen_card_byte(3);gen_card_byte(0);gen_card_byte(0);gen_card_byte(0);assert(gen_card_byte(0)==0xa5);card_wr(0x7871,0x1000);
  assert(web_stock_card_reads()==1&&!web_stock_card_writes());assert(web_stock_card_eject(web_stock_card_revision()));
  assert(web_stock_card_run(100)); /* advance actual native CPU; no card present */
  card_wr(0x7871,0x1000);assert(stock_card_idle());
 }
 return stock_card_idle()&&!sm_card_in();
}
int web_stock_restore_probe_open(void){return gen_open();}
int web_stock_restore_probe_mount_refused(void){return stock_restore_used&&stock_ever_mounted&&!web_stock_card_media()&&!web_stock_card_mount(web_stock_card_revision(),0x20000);}
