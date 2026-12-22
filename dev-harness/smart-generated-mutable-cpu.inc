/* Only fixed generated CPU and fixed volatile card. No stock input or direct
 * peripheral commands. The existing native card model has WEL, no WIP. */
#include "smart-mutable-cpu-program.inc"
static bool mutable_mounted,mutable_restored;
int smart_mut_cpu_open(unsigned mode){
 if(ready||mode>1)return 0;
 uint8_t *b=web_reserve();if(!b)return 0;
 memset(b,0,SMART_SIZE);memcpy(b,"GP-SPIF-HEADER--",16);
 b[0x7c]=0x00;b[0x7d]=0x91;
 const uint16_t *code=mode?smart_mut_code_1:smart_mut_code_0;
 unsigned n=mode?sizeof smart_mut_code_1/2:sizeof smart_mut_code_0/2;
 for(unsigned i=0;i<n;i++){b[0x200+2*i]=code[i];b[0x201+2*i]=code[i]>>8;}
 return web_open(SMART_SIZE);
}
int smart_mut_cpu_mount(uint32_t revision){
 if(mutable_mounted||mutable_restored)return 0;
 if(!web_fixture_card_mount(revision))return 0;
 mutable_mounted=true;return 1;
}
int smart_mut_cpu_eject(uint32_t revision){return web_fixture_card_eject(revision);}
uint32_t smart_mut_cpu_revision(void){return web_fixture_card_revision();}
uint32_t smart_mut_cpu_flags(void){return web_fixture_card_flags();}
uint32_t smart_mut_cpu_reads(void){return ready&&cd&&cd->page==fixture_card_page?cd->reads:0;}
uint32_t smart_mut_cpu_writes(void){return ready&&cd&&cd->page==fixture_card_page?cd->writes:0;}
int smart_mut_cpu_run(unsigned us){return us==100&&web_run(us);}
void smart_mut_cpu_keys(unsigned mask){if(mask==0||mask==16)web_keys(mask);}
uint32_t smart_mut_cpu_rtc(void){return web_fixture_card_rtc_snapshot();}
uintptr_t smart_mut_cpu_nor(void){return fixture_card_bus_idle()&&!sm_card_in()?web_flash_snapshot():0;}
uint8_t *smart_mut_cpu_rtc_slot(void){return web_rtc_slot();}
int smart_mut_cpu_restore(uint32_t n){
 if(!ready||mutable_mounted||mutable_restored||sm_cycles()!=0||sm_card_in()||n>sizeof web_rtc_buffer||!n)return 0;
 mutable_restored=true;
 return web_rtc_install(n)&&fixture_card_bus_idle()&&!sm_card_in();
}
uint64_t smart_mut_cpu_cycles(void){return sm_cycles();}
uint32_t smart_mut_cpu_nor_revision(void){return web_flash_revision();}
uint32_t smart_mut_cpu_nor_phase(void){return web_flash_phase();}
uintptr_t smart_mut_cpu_frame(void){return (uintptr_t)web_frame();}
int smart_mut_cpu_media_matches(unsigned stage){
 if(!ready||!mutable_mounted||stage>2)return 0;
 for(unsigned i=0;i<sizeof fixture_card_media;i++){
  uint8_t expected=stage==2?0:0xff;
  if(stage==0&&i==0)expected=0x7a;
  if(stage==1&&i==0x1000)expected=0x05;
  if(fixture_card_media[i]!=expected)return 0;
 }
 return 1;
}
void smart_mut_cpu_discard(void){
 if(ready&&cd&&sm_card_in())sm_card_insert(NULL,0);
 memset(fixture_card_media,0,sizeof fixture_card_media);web_close();
}
