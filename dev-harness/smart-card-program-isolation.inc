#ifdef NDEBUG
#error "Generated diagnostic requires active C assertions; compile with -UNDEBUG"
#endif
#include <assert.h>
/* Generated removable media only. No retail card header or guest game. */
static uint8_t iso_spi(uint8_t value){
 card_wr(0x7942,value);assert(card_reg(0x7943,0)==1);return (uint8_t)card_reg(0x7944,0);
}
static void iso_begin(void){card_wr(0x7871,0);}
static void iso_end(void){card_wr(0x7871,0x1000);}
static void iso_program(uint8_t a,uint8_t b){
 iso_begin();iso_spi(0x02);iso_spi(0);iso_spi(0x0f);iso_spi(0xff);iso_spi(a);iso_spi(b);iso_end();
}
static void iso_read(uint8_t a,uint8_t b){
 iso_begin();iso_spi(0x03);iso_spi(0);iso_spi(0x0f);iso_spi(0xff);
 assert(iso_spi(0)==a&&iso_spi(0)==b);iso_end();
}
static void iso_wel(void){iso_begin();iso_spi(0x06);iso_end();}
int web_fixture_card_program_isolation(void){
 if(!ready||!cd||!flash||sm_card_in()||flash_words!=SMART_SIZE/2)return 0;
 iso_end();
 uint8_t *prior=malloc(SMART_SIZE);if(!prior)return 0;
 memcpy(prior,flash,SMART_SIZE);
 const uint32_t rev=web_fixture_card_revision(),nor=web_flash_revision();
 assert(web_fixture_card_mount(rev));
 const uint32_t mounted=web_fixture_card_revision();
 iso_read(0xff,0xff);
 iso_program(0x3c,0xa5);iso_read(0xff,0xff);
 iso_wel();iso_program(0x3c,0xa5);iso_read(0x3c,0xa5);
 iso_program(0xf0,0x0f);iso_read(0x3c,0xa5);
 iso_wel();iso_program(0xf0,0x0f);iso_read(0x30,0x05);
 uint32_t stats[2];sm_card_stats(stats);assert(stats[0]==10&&stats[1]==4);
 assert(!web_fixture_card_rtc_snapshot()&&!web_fixture_card_rtc_install(4));
 assert(memcmp(prior,flash,SMART_SIZE)==0&&web_flash_revision()==nor&&!web_flash_phase());
 assert(web_fixture_card_eject(mounted));
 assert(!sm_card_in()&&web_fixture_card_rtc_snapshot()>0);
 assert(web_fixture_card_mount(web_fixture_card_revision()));
 iso_read(0xff,0xff);
 assert(web_fixture_card_eject(web_fixture_card_revision()));
 assert(!sm_card_in()&&memcmp(prior,flash,SMART_SIZE)==0&&web_flash_revision()==nor&&!web_flash_phase());
 free(prior);return 1;
}
