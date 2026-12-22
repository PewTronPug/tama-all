/* Isolated generated-only card reader -> internal NOR diagnostic.
 * Fixed non-stock record, once-only readonly card mount and clean eject
 * before native write approval. No usage/header manipulation or arbitrary
 * stock firmware/card/NOR input. */
#include "smart-card-nor-program.inc"
static unsigned card_nor_mode,card_nor_restore_kind,card_nor_stage,card_nor_reads;
static bool card_nor_restored,card_nor_started;
static unsigned card_nor_key_mask;
static uint8_t generated_card_byte(unsigned i){
 uint8_t b=smart_card_nor_record[i];
 if((card_nor_mode==1||card_nor_mode==2)&&i==6)b^=0x80;
 if(card_nor_mode==2&&i>=14){
  unsigned sum=0;for(unsigned n=0;n<14;n++)sum+=generated_card_byte(n);
  b=(uint8_t)(i==14?sum>>8:sum);
 }
 return b;
}
int smart_card_nor_open(unsigned mode,unsigned restore_kind){
 if(ready||mode>6||restore_kind>4||(restore_kind==2&&mode)||(restore_kind==3&&mode!=1&&mode!=2&&mode!=6)||(restore_kind==4&&mode))return 0;
 card_nor_mode=mode;card_nor_restore_kind=restore_kind;
 uint8_t *b=web_reserve();if(!b)return 0;
 memset(b,0,SMART_SIZE);memcpy(b,"GP-SPIF-HEADER--",16);b[0x7c]=0;b[0x7d]=0x91;
 memset(b+0x6000,0xff,0x1000);
 if(restore_kind==2)memcpy(b+0x6000,smart_card_nor_record,sizeof smart_card_nor_record);
 const uint16_t *code=mode==3?smart_card_nor_code_3:mode==4?smart_card_nor_code_4:mode==5?smart_card_nor_code_5:mode==6?smart_card_nor_code_6:smart_card_nor_code_0;
 unsigned n=mode==3?sizeof smart_card_nor_code_3/2:mode==4?sizeof smart_card_nor_code_4/2:mode==5?sizeof smart_card_nor_code_5/2:mode==6?sizeof smart_card_nor_code_6/2:sizeof smart_card_nor_code_0/2;
 for(unsigned i=0;i<n;i++){b[0x200+2*i]=code[i];b[0x201+2*i]=code[i]>>8;}
 return web_open(SMART_SIZE);
}
uint32_t smart_card_nor_marker(void){return ready?RAM(0x842):0;}
uint32_t smart_card_nor_revision(void){return web_fixture_card_revision();}
uint32_t smart_card_nor_flags(void){return web_fixture_card_flags();}
uint32_t smart_card_nor_nor_revision(void){return web_flash_revision();}
uint32_t smart_card_nor_nor_phase(void){return web_flash_phase();}
uint32_t smart_card_nor_fault(void){return lab_card_readonly_fault;}
int smart_card_nor_mount(uint32_t revision){
 if(card_nor_stage||card_nor_restore_kind||card_nor_restored||!web_fixture_card_mount(revision))return 0;
 for(unsigned i=0;i<16;i++)fixture_card_media[0xff8+i]=generated_card_byte(i);
 card_nor_stage=1;return 1;
}
int smart_card_nor_media_matches(unsigned stage){
 if(!ready||stage>1)return 0;
 for(unsigned i=0;i<sizeof fixture_card_media;i++){
  unsigned b=stage==1?0:i==0?0x7a:i>=0xff8&&i<0x1008?generated_card_byte(i-0xff8):255;
  if(fixture_card_media[i]!=b)return 0;
 }
 return 1;
}
uint32_t smart_card_nor_reads(void){return sm_card_in()?cd->reads:card_nor_reads;}
uint32_t smart_card_nor_writes(void){return sm_card_in()?cd->writes:0;}
int smart_card_nor_eject(uint32_t revision){
 unsigned marker=smart_card_nor_marker();
 if(card_nor_stage!=1||card_nor_key_mask||lab_card_readonly_fault||!(marker==0xa1||marker==0xe1||marker==0xe3)||!smart_card_nor_media_matches(0)||cd->writes)return 0;
 unsigned reads=cd->reads;
 if(!web_fixture_card_eject(revision))return 0;
 card_nor_reads=reads;card_nor_stage=2;return 1;
}
int smart_card_nor_keys(unsigned mask){
 if(!ready||mask>16||(mask!=0&&mask!=16)||card_nor_restore_kind||card_nor_restored||lab_card_readonly_fault)return 0;
 if(mask&&card_nor_key_mask)return 0;
 if(mask&&!(card_nor_stage==1&&!card_nor_started&&smart_card_nor_marker()==0)&&!(card_nor_stage==2&&smart_card_nor_marker()==0xa1)&&!(card_nor_stage==3&&smart_card_nor_marker()==0xb1))return 0;
 if(mask&&card_nor_stage==1)card_nor_started=true;
 if(mask&&card_nor_stage==2)card_nor_stage=3;
 if(mask&&card_nor_stage==3&&smart_card_nor_marker()==0xb1)card_nor_stage=4;
 card_nor_key_mask=mask;web_keys(mask);return 1;
}
int smart_card_nor_run(unsigned us){return ready&&!card_nor_restore_kind&&!card_nor_restored&&!lab_card_readonly_fault&&us==100&&web_run(us)&&!lab_card_readonly_fault;}
uint32_t smart_card_nor_rtc(void){return !lab_card_readonly_fault&&!card_nor_key_mask?web_fixture_card_rtc_snapshot():0;}
uintptr_t smart_card_nor_nor(void){return !lab_card_readonly_fault&&!card_nor_key_mask&&fixture_card_bus_idle()&&!sm_card_in()?web_flash_snapshot():0;}
uint8_t *smart_card_nor_rtc_slot(void){return web_rtc_slot();}
int smart_card_nor_restore(uint32_t n){
 if(!ready||!card_nor_restore_kind||card_nor_restored||card_nor_stage||sm_cycles()!=0||sm_card_in()||n>sizeof web_rtc_buffer||!n)return 0;
 card_nor_restored=true;
 return web_rtc_install(n)&&fixture_card_bus_idle()&&!sm_card_in()&&smart_card_nor_marker()==(card_nor_restore_kind==2?0xa2:card_nor_restore_kind==3?(card_nor_mode==1?0xe1:0xe3):card_nor_restore_kind==4?0xa1:0);
}
uint64_t smart_card_nor_cycles(void){return sm_cycles();}
uintptr_t smart_card_nor_frame(void){return (uintptr_t)web_frame();}
void smart_card_nor_discard(void){
 if(ready&&cd&&sm_card_in())sm_card_insert(NULL,0);
 memset(fixture_card_media,0,sizeof fixture_card_media);web_close();
}
