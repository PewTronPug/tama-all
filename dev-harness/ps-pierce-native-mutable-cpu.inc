/* Separate fixed generated CPU-only software; no caller ROM/media or direct
 * SIO host writes. Synthetic component timing, not retail behavior. */
#include "ps-pierce-mutable-cpu-program.inc"
static unsigned mutable_mode;
EX int ps_mut_cpu_open(unsigned mode){
 if(opened||(mode!=0&&mode!=2))return 0;
 mutable_mode=mode;
 memset(rom,0,sizeof rom);put(rom+0x400000,0x02000400);
 const uint16_t *code=mode==2?mutable_code_2:mutable_code_0;
 const unsigned n=mode==2?sizeof mutable_code_2/2:sizeof mutable_code_0/2;
 for(unsigned i=0;i<n;i++){rom[0x400+2*i]=(uint8_t)code[i];rom[0x401+2*i]=(uint8_t)(code[i]>>8);}
 memcpy(digest,mode==2?mutable_digest_2:mutable_digest_0,32);
 return color_open(13,ROM_MAX);
}
EX int ps_mut_cpu_attach(void){return opened&&lab_pierce_attach(m,edition);}
EX int ps_mut_cpu_detach(void){return opened&&lab_pierce_detach(m);}
EX int ps_mut_cpu_tick(unsigned us){return opened&&us==20&&!lab_pierce.discard&&color_tick(us)&&!lab_pierce.discard;}
EX void ps_mut_cpu_keys(unsigned mask){if(opened&&mask<=1)color_keys(mask);}
EX int ps_mut_cpu_advance(unsigned n){return opened&&m&&lab_pierce.guest==m&&!lab_pierce.discard&&pierce_advance(n);}
EX uint32_t ps_mut_cpu_flags(void){return !opened?0:(lab_pierce.guest==m?1u:0)|(lab_pierce.selected?2u:0)|(lab_pierce.discard?4u:0)|(pierce_busy()?8u:0);}
EX uint32_t ps_mut_cpu_save(void){return opened&&!lab_pierce.guest&&!lab_pierce.discard?lab_unchecked_save():0;}
EX uint32_t ps_mut_cpu_blob(void){return opened&&!lab_pierce.guest&&!lab_pierce.discard?(uint32_t)(uintptr_t)blob:0;}
EX int ps_mut_cpu_restore(uint32_t n){return opened&&!lab_pierce.guest&&!lab_pierce.discard&&m->cycles==0&&lab_unchecked_restore(n);}
EX uint64_t ps_mut_cpu_cycles(void){return color_cycles();}
EX uint32_t ps_mut_cpu_pc(void){return color_pc();}
EX uint32_t ps_mut_cpu_terminal(void){return mutable_mode==2?MUTABLE_TERMINAL_2:MUTABLE_TERMINAL_0;}
EX uint32_t ps_mut_cpu_frame(void){return (uint32_t)(uintptr_t)color_frame();}
EX int ps_mut_cpu_media_matches(unsigned stage){
 if(!opened||stage>2||!chip.initialized)return 0;
 for(uint32_t a=0;a<SZ;a++){
  uint8_t expected=reference_byte(a);
  if(stage==1){if(a==0x1ff)expected=0;else if(a==0x100)expected&=0x0f;}
  if(stage==2&&a<SECTOR)expected=255;
  if(chip.media[a]!=expected)return 0;
 }
 return 1;
}
