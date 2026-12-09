#define main prior_observe
#include "observe.c"
#undef main

/* QA format only. This is deliberately bound to one local build/ABI and model.
   Pointers and JIT caches are never taken from disk. */
#define CLEAR_FIELD(e,field) memset(&(e)->field,0,sizeof (e)->field)
typedef struct {
 Emu cpu;
 uint16_t pixels[128][128];
 unsigned char nfc[sizeof g_pn];
 uint64_t cycles_rem;
 uint32_t ms_rem; uint8_t care_ready;
} ResumeBody;
enum { SNAP_HEAD=32, SNAP_TAG=0x26093502u, SNAP_BASE=SNAP_HEAD+sizeof(ResumeBody), SNAP_MAX=SNAP_BASE+F_MAX+4 };

static void strip_host(Emu *e){
 CLEAR_FIELD(e,rom);CLEAR_FIELD(e,rom_fast);CLEAR_FIELD(e,rom_fast_len);
 CLEAR_FIELD(e,rom_src);CLEAR_FIELD(e,rom_blk);CLEAR_FIELD(e,fw_ptr);
 e->fw_lo=UINT32_MAX;e->fw_len=0;CLEAR_FIELD(e,ovl.mem);
 CLEAR_FIELD(e,lcd.gram);CLEAR_FIELD(e,pg_base);
 memset((uint8_t*)e+offsetof(Emu,jit_left),0,offsetof(Emu,flash_busy)-offsetof(Emu,jit_left));
 memset((uint8_t*)e+offsetof(Emu,jit_rom),0,offsetof(Emu,f_n)-offsetof(Emu,jit_rom));
}
static void capture_body(ResumeBody *b){
 memset(b,0,sizeof *b);memcpy(&b->cpu,m,sizeof *m);strip_host(&b->cpu);
 memcpy(b->pixels,gram,sizeof gram);memcpy(b->nfc,&g_pn,sizeof g_pn);
 b->cycles_rem=rem_cycles;b->ms_rem=rem_ms;b->care_ready=(uint8_t)(care_hunger_initialized!=0);
}
static bool source_supported(void){
 return model_id==3&&m->rom==flash&&m->lcd.gram==gram&&m->rom_fast==flash&&!m->rom_fast_len&&
 !g_pn.wr&&!g_pn.tx&&!g_pn.q_n&&!g_pn.fifo_n&&!(reg8(IR_STAT)&1)&&
 !m->stopped&&!m->ext_count&&!m->btn_mask&&!(m->halted&&!m->halt_hard);
}
static size_t snap_capture(const uint8_t *base,uint8_t *out){
 if(!source_supported())return 0;
 ResumeBody b;capture_body(&b);
 size_t len=flash_capture_full(m,base,out+SNAP_BASE,F_MAX);if(!len)return 0;
 memset(out,0,SNAP_HEAD);
 memcpy(out,"4UQ1",4);fput(out+4,SNAP_TAG);fput(out+8,sizeof b);fput(out+12,(uint32_t)len);fput(out+16,model_id);
 memcpy(out+SNAP_HEAD,&b,sizeof b);
 fput(out+SNAP_BASE+len,fcrc(out,SNAP_BASE+len));
 return SNAP_BASE+len+4;
}
static bool snap_preflight(const uint8_t *base,const uint8_t *in,size_t n,ResumeBody *b){
 if(n<SNAP_BASE+4||n>SNAP_MAX||memcmp(in,"4UQ1",4)||fget(in+4)!=SNAP_TAG||
 fget(in+8)!=sizeof *b||fget(in+16)!=3||model_id!=3||fget(in+20)||fget(in+24)||fget(in+28))return false;
 const size_t fn=fget(in+12);
 if(fn!=n-SNAP_BASE-4||fcrc(in,n-4)!=fget(in+n-4)||!flash_preflight_full(m,base,in+SNAP_BASE,fn))return false;
 memcpy(b,in+SNAP_HEAD,sizeof *b);Emu *e=&b->cpu;Emu sanitized;memcpy(&sanitized,e,sizeof sanitized);strip_host(&sanitized);
 if(memcmp(&sanitized,e,sizeof *e)||memcmp(&e->dev,&m->dev,sizeof e->dev)||
 e->par_base||e->stopped||e->ext_count||e->btn_mask||e->flash_busy||e->flash_state||e->flash_autoselect||e->flash_lost_writes||
 (e->halted&&!e->halt_hard)||e->pending_level>7||e->pending_irq>68||e->last_tick>e->cycles||
 e->cycles-e->last_tick>256||e->rtc_cyc>=1000||b->cycles_rem>=1000000||b->ms_rem>=1000||b->care_ready>1) return false;
 const DeviceProfile *d=&e->dev;
 if((e->pc&1)||!(e->pc-d->rom_base<d->rom_size||e->pc-d->a0ram_base<d->a0ram_size||
                    e->pc-d->ivram_base<d->ivram_size||e->pc-d->dstram_base<d->dstram_size))return false;
 if(!ram_stack(e->sp,d->a0ram_base,d->a0ram_size)&&!ram_stack(e->sp,d->ivram_base,d->ivram_size)&&
    !ram_stack(e->sp,d->dstram_base,d->dstram_size))return false;
 if(e->ttbr&3||e->ttbr-d->rom_base>d->rom_size-0x200)return false;
 if(e->lcd.argc<0||e->lcd.argc>16||e->lcd.pix_n<0||e->lcd.pix_n>=((e->lcd.colmod&15)==5?2:3))return false;
 memset(&sanitized,0,sizeof sanitized);sanitized.dev=e->dev;
 memcpy(sanitized.ioram,e->ioram,sizeof sanitized.ioram);itc_scan(&sanitized);
 if(e->pending_irq!=sanitized.pending_irq||e->pending_level!=sanitized.pending_level||e->wake_req!=sanitized.wake_req)return false;
 __typeof__(g_pn) pn;memcpy(&pn,b->nfc,sizeof pn);
 if(pn.wr||pn.tx||pn.q_n||pn.fifo_n||(e->ioram[IR_STAT-d->io_base]&1))return false;
 const uint8_t *f=in+SNAP_BASE;uint32_t mask[4]={0};
 if((unsigned)e->ovl.n!=fget(f+8)||(unsigned)e->flash_dirty!=fget(f+12))return false;
 for(unsigned i=0;i<OVL_SLOTS;i++){
  uint32_t at=fget(f+48+4*i); if(e->ovl.base[i]!=at)return false;
  if(at!=UINT32_MAX&&(at>>16)){unsigned blk=at>>16;mask[blk>>5]|=1u<<(blk&31);}
 }
 return !memcmp(mask,e->ovl_blk,sizeof mask);
}
static bool snap_restore(const uint8_t *base,const uint8_t *in,size_t n){
 ResumeBody b;if(!snap_preflight(base,in,n,&b))return false;
 memcpy(m,&b.cpu,sizeof *m);m->rom=m->rom_fast=flash;m->lcd.gram=gram;tc_rom_linear(m,flash);
 memset(m->ovl_blk,0,sizeof m->ovl_blk);
 for(unsigned i=0;i<OVL_SLOTS;i++)m->ovl.mem[i]=pool+i*OVL_SIZE;
 flash_apply_full(m,flash,in+SNAP_BASE);
 memcpy(gram,b.pixels,sizeof gram);memcpy(&g_pn,b.nfc,sizeof g_pn);
 rem_cycles=b.cycles_rem;rem_ms=b.ms_rem;care_hunger_initialized=b.care_ready;
 return true;
}

/* WASM-only adapter. JS computes the immutable ROM digest with WebCrypto. */
static uint8_t rom_input[F_IMAGE], snap_io[SNAP_MAX], rgba[65536], rom_digest[32];
unsigned char *SHA256(const unsigned char *in,size_t n,unsigned char *out){
 if(in!=rom_input||n!=F_IMAGE)return NULL;
 memcpy(out,rom_digest,sizeof rom_digest);return out;
}
#define EX __attribute__((visibility("default")))
EX uint8_t *fouru_rom_input(void){return rom_input;}
EX uint8_t *fouru_sha_input(void){return rom_digest;}
EX uint8_t *fouru_snap_io(void){return snap_io;}
EX uint32_t fouru_max_snap(void){return SNAP_MAX;}
EX int fouru_open(void){return pp_web_tama_open(rom_input,F_IMAGE,3);}
EX uint32_t fouru_save(void){return (uint32_t)snap_capture(rom_input,snap_io);}
EX int fouru_restore(uint32_t len){return len<=SNAP_MAX&&snap_restore(rom_input,snap_io,len);}
EX int fouru_restore_legacy(uint32_t len){return len==F_IMAGE&&pp_web_tama_restore(snap_io,len);}
EX void fouru_tick(uint32_t us){pp_web_tama_run(us);}
EX void fouru_keys(uint32_t mask){pp_web_tama_buttons(mask&7);}
EX uint8_t *fouru_frame(void){pp_web_tama_frame(rgba);return rgba;}
EX uint32_t fouru_sound(void){return pp_web_tama_audio();}
EX uint32_t fouru_care(void){return pp_web_tama_care();}
EX uint32_t fouru_clock(void){return periph_rtc_get(m);}
EX uint64_t fouru_cycles(void){return m->cycles;}
