/* Private generated-only read audit. No retail card bytes or use-limit changes.
 * Any command outside actual archived read/status/ID commands quarantines the
 * entire disposable guest before the native card device changes state. */
#ifdef NDEBUG
#error "Generated diagnostic requires active C assertions; compile with -UNDEBUG"
#endif
#include <assert.h>
static uint8_t ro_byte(uint8_t value) {
 card_wr(0x7942,value);
 if(lab_card_readonly_fault)return 0;
 assert(card_reg(0x7943,0)==1);return (uint8_t)card_reg(0x7944,0);
}
static void ro_begin(void){card_wr(0x7871,0);}
static void ro_end(void){card_wr(0x7871,0x1000);}
static void ro_read(uint8_t command) {
 ro_begin();ro_byte(command);ro_byte(0);ro_byte(0);ro_byte(0);if(command==0x13)ro_byte(0);
 assert(ro_byte(0)==0x7a);ro_end();
}
static int web_fixture_card_readonly_audit(void) {
 if(!ready||!cd||!flash||sm_card_in()||flash_words!=SMART_SIZE/2)return 0;
 ro_end();uint8_t *nor=malloc(SMART_SIZE);if(!nor)return 0;memcpy(nor,flash,SMART_SIZE);
 uint32_t before=web_flash_revision(),rev=web_fixture_card_revision();
 assert(web_fixture_card_mount(rev));
 assert(!lab_card_readonly_fault);
 ro_read(0x03);ro_read(0x13);
 ro_begin();ro_byte(0x05);assert(ro_byte(0)==0);ro_end();
 ro_begin();ro_byte(0x9f);assert(ro_byte(0)==0xc8&&ro_byte(0)==0x40&&ro_byte(0)==17);ro_end();
 assert(cd->writes==0&&!cd->wel&&web_fixture_card_reads()==2);
 assert(!web_fixture_card_rtc_snapshot());
 assert(web_fixture_card_eject(web_fixture_card_revision()));
 assert(!sm_card_in()&&web_fixture_card_rtc_snapshot()>0);
 assert(web_fixture_card_mount(web_fixture_card_revision()));
 uint32_t mounted=web_fixture_card_revision();
 ro_begin();ro_byte(0x06);
 /* Native write-enable never receives the prohibited command. No pretending
    the write succeeded; the result is permanently quarantined, not resumable. */
 assert(lab_card_readonly_fault&&!cd->wel&&!cd->writes&&!cd->n&&!cd->cnt);
 ro_byte(0x02);ro_byte(0x00);ro_byte(0x00);ro_byte(0x00);ro_byte(0x00);ro_end();
 assert(fixture_card_media[0]==0x7a&&fixture_card_media[1]==0xff);
 assert(!web_fixture_card_eject(mounted)&&!web_fixture_card_mount(mounted));
 assert(!web_fixture_card_rtc_snapshot()&&!web_fixture_card_rtc_install(4));
 assert(memcmp(nor,flash,SMART_SIZE)==0&&web_flash_revision()==before&&!web_flash_phase());
 free(nor);return 1;
}

// Sole generated-mode entry point: no external firmware or media input,
// no raw runtime exports, and one terminal audit per instance.
int web_fixture_card_readonly_generated(void){
 if(lab_card_readonly_fault||ready)return 0;
 uint8_t *bank=web_reserve();if(!bank)return 0;
 memset(bank,0,SMART_SIZE);memcpy(bank,"GP-SPIF-HEADER--",16);
 bank[0x7c]=0;bank[0x7d]=0x90;
 if(!web_open(SMART_SIZE)){web_close();return 0;}
 int result=web_fixture_card_readonly_audit();web_close();return result;
}
