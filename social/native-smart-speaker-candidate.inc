/* Original native u'nSP/Smart SPU speaker output only. No mic ingress,
 * card media, acoustic frame parser, stock firmware or production API. */
#include "d2-speaker-program.inc"
static unsigned d2_opened,d2_restored,d2_lane;
int d2_speaker_open(unsigned lane){
 if(ready||d2_opened||lane>1)return 0;
 uint8_t *b=web_reserve();if(!b)return 0;
 memset(b,0,SMART_SIZE);memcpy(b,"GP-SPIF-HEADER--",16);b[0x7c]=0;b[0x7d]=0x91;
 const uint16_t *code=lane?d2_speaker_code_1:d2_speaker_code_0;
 unsigned n=lane?sizeof d2_speaker_code_1/2:sizeof d2_speaker_code_0/2;
 for(unsigned i=0;i<n;i++){b[0x200+2*i]=code[i];b[0x201+2*i]=code[i]>>8;}
 if(!web_open(SMART_SIZE))return 0;
 d2_opened=1;d2_lane=lane;return 1;
}
int d2_speaker_run(unsigned us){return ready&&d2_opened&&us==100&&web_run(us);}
int d2_speaker_keys(unsigned mask){if(!ready||(mask!=0&&mask!=16))return 0;web_keys(mask);return 1;}
uint32_t d2_speaker_pending(void){return ready?(uint32_t)(aw-ar):0;}
uint32_t d2_speaker_drain(void){return ready?web_drain():0;}
int16_t *d2_speaker_pcm(void){return web_pcm();}
uint64_t d2_speaker_cycles(void){return ready?sm_cycles():0;}
unsigned d2_speaker_status(void){return ready?sm_spu_status():0;}
unsigned d2_speaker_pc(void){return ready?unsp_lpc(&LC):0;}
unsigned d2_speaker_terminal(void){return d2_lane?D2_SPEAKER_TERMINAL_1:D2_SPEAKER_TERMINAL_0;}
unsigned d2_speaker_card_absent(void){return ready&&!sm_card_in()&&!CARD_SEL()&&!cd->cnt&&!cd->n&&!cd->wel;}
unsigned d2_speaker_nor_revision(void){return ready?web_flash_revision():0;}
unsigned d2_speaker_nor_phase(void){return ready?web_flash_phase():0;}
uint32_t d2_speaker_rtc(void){
 if(!ready||d2_speaker_pending()||!d2_speaker_card_absent()||web_flash_phase())return 0;
 return web_rtc_snapshot();
}
uint8_t *d2_speaker_rtc_slot(void){return web_rtc_slot();}
uintptr_t d2_speaker_nor(void){return ready&&d2_speaker_card_absent()&&!web_flash_phase()?web_flash_snapshot():0;}
static int d2_speaker_lane_state(unsigned n){
 const unsigned start=32u+2u*0x900u,period=d2_lane?24u:16u,q=period/4;
 if(n<start+2u*(period+1))return 0;
 for(unsigned i=0;i<=period;i++){
  uint16_t v=(uint16_t)web_rtc_buffer[start+2*i]|(uint16_t)((uint16_t)web_rtc_buffer[start+2*i+1]<<8);
  uint16_t expected=i==period?0xffffu:i<q|| (i>=2*q&&i<3*q)?0x8000u:i<2*q?(d2_lane?0xc000u:0xb000u):(d2_lane?0x4000u:0x5000u);
  if(v!=expected)return 0;
 }
 return 1;
}
int d2_speaker_restore(unsigned n){
 if(!ready||d2_restored||sm_cycles()||d2_speaker_pending()||sm_card_in()||!n||n>sizeof web_rtc_buffer||!d2_speaker_lane_state(n))return 0;
 if(!web_rtc_install(n))return 0;
 d2_restored=1;return d2_speaker_card_absent()&&!web_flash_phase()&&!d2_speaker_pending();
}
uintptr_t d2_speaker_frame(void){return (uintptr_t)web_frame();}
void d2_speaker_close(void){if(ready)web_close();}
/* Read-only fresh-boot observation for direct rejection regression; not a
 * certified checkpoint and never available after a guest has advanced. */
uint32_t d2_speaker_fresh_raw(void){
 if(!ready||sm_cycles()||d2_speaker_pending()||sm_card_in()||web_flash_phase())return 0;
 return web_rtc_snapshot();
}
