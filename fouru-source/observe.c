#include <assert.h>
#include <stdio.h>
#include "third_party/tama/tc_all.c"
#include "native/web_tama.c"

#include "flash_full.c"
static void verify_flash(const char *screen,const uint8_t *base) {
 static Emu t;
 static uint8_t image[F_IMAGE], tgtpool[OVL_SIZE*OVL_SLOTS], packet[F_MAX], roundtrip[F_MAX];
 memset(&t,0,sizeof t);memcpy(image,base,F_IMAGE);memset(tgtpool,0,sizeof tgtpool);
 t.dev=m->dev;t.par_base=m->par_base;t.rom=image;tc_rom_linear(&t,image);
 for(unsigned i=0;i<OVL_SLOTS;i++){t.ovl.base[i]=UINT32_MAX;t.ovl.mem[i]=tgtpool+i*OVL_SIZE;}
 size_t n=flash_capture_full(m,base,packet,F_MAX);
 assert(n&&flash_preflight_full(&t,base,packet,n));
 const uint32_t crc=fget(packet+n-4);
 packet[n-5]^=1;assert(!flash_preflight_full(&t,base,packet,n));packet[n-5]^=1;
 unsigned live=0;for(unsigned i=0;i<OVL_SLOTS;i++)if(m->ovl.base[i]!=UINT32_MAX)live++;
 assert(live>2);
 unsigned first=0;while(m->ovl.base[first]==UINT32_MAX)first++;
 const uint32_t orig=fget(packet+48+4*first);fput(packet+48+4*first,F_IMAGE);
 fput(packet+n-4,fcrc(packet,n-4));
 assert(!flash_preflight_full(&t,base,packet,n)&&!memcmp(image,base,F_IMAGE)&&!t.ovl.n);
 fput(packet+48+4*first,orig);fput(packet+n-4,crc);
 flash_apply_full(&t,image,packet);
 assert(flash_capture_full(&t,base,roundtrip,F_MAX)==n&&!memcmp(packet,roundtrip,n));
 assert(!memcmp(image,m->rom,F_IMAGE));
 for(unsigned i=0;i<OVL_SLOTS;i++)if(m->ovl.base[i]!=UINT32_MAX)
  for(unsigned off=0;off<OVL_SIZE;off+=37){
   const uint32_t a=m->dev.rom_base+m->ovl.base[i]+off;
   assert(mem_read8(m,a)==mem_read8(&t,a));
  }
 printf("flash %s: %u exact active slots, %zu bytes, preflight rejection and native read parity\\n",screen,live,n);
}

static const char *flag(bool v) { return v ? "true" : "false"; }

static const uint8_t *baseline;
static uint8_t reg8(uint32_t addr) { return m->ioram[addr-m->dev.io_base]; }
static uint16_t reg16(uint32_t addr) { return (uint16_t)(reg8(addr) | reg8(addr+1)<<8); }

// Pure address checks: no guest reads that could advance flash or drain UART.
static bool ram_stack(uint32_t sp,uint32_t base,uint32_t size) {
    return !(sp&3) && sp>=base+8 && sp<=base+size;
}
static bool code_address(uint32_t pc) {
    const DeviceProfile *d=&m->dev;
    return !(pc&1) && (pc-d->rom_base<d->rom_size ||
        pc-d->a0ram_base<d->a0ram_size || pc-d->ivram_base<d->ivram_size ||
        pc-d->dstram_base<d->dstram_size);
}
static bool bounded_pos(int n) { return 0<=n && n<=UINT16_MAX; }

static void observe(const char *screen, unsigned ms) {
    bool hard=m->halted && m->halt_hard, timed=m->halted && !m->halt_hard;
    bool scheduler_ok=m->last_tick<=m->cycles && m->cycles-m->last_tick<=256;
    bool wrapper_ok=rem_cycles<1000000 && rem_ms<1000;
    bool cpu_boundary=code_address(m->pc) && !m->ext_count && !m->stopped;
    bool cpu_width=m->cycles<=UINT32_MAX && m->last_tick<=UINT32_MAX &&
        m->wake_at<=UINT32_MAX;
    bool stack_ok=ram_stack(m->sp,m->dev.a0ram_base,m->dev.a0ram_size) ||
        ram_stack(m->sp,m->dev.ivram_base,m->dev.ivram_size) ||
        ram_stack(m->sp,m->dev.dstram_base,m->dev.dstram_size);
    bool vector_range=!(m->ttbr&3) &&
        m->ttbr-m->dev.rom_base<=m->dev.rom_size-0x200;
    bool wrapper_extra=care_hunger_initialized || id_call_clock_us || id_call_first_us ||
        id_call_expiry_us || id_call_last_hz || id_call_step || id_call_active;

    bool transport=g_pn.wr || g_pn.tx || g_pn.q_n || g_pn.fifo_n || (reg8(IR_STAT)&1);
    bool uart_mask_ok=!((reg8(0x300276)|reg8(0x300286)) & ~0x38);
    bool nfc=m->dev.nfc_pn512 && g_pn.reg[0x37]==0x82 && !(g_pn.reg[1]&15) &&
        !transport && uart_mask_ok && m->dev.osc3_hz==30000000;
    bool rtc=m->rtc_cyc<1000 && !reg8(0x301900) && !reg8(0x301904) &&
        !reg8(0x301908) && !reg8(0x30190c);
    bool timer_mclk=m->cmu.mclk_hz==30000000;
    bool timer_control=true, timer_phase=true, timer_mirror=true, timer_active_mode=true, timer_irq_fields=true;
    bool unmodeled_irq=reg8(0x300270)||reg8(0x300277)||reg8(0x300280)||reg8(0x300287);
    unsigned vector=0,level=0;
    for(unsigned channel=0;channel<6;++channel) {
        uint32_t addr=0x300780+8*channel;
        unsigned control=reg8(addr+6), clock=reg8(0x3007e0+2*channel);
        unsigned group=channel/2, shift=4*(channel&1);
        unsigned en=reg8(0x300272+group), fl=reg8(0x300282+group), pr=reg8(0x300266+group);
        unsigned compare=(en&fl)>>(shift+2)&3, priority=(pr>>shift)&7;
        const T16 *t=&m->t16[channel];
        timer_control &= control<=1 && clock<=15 && t->a_fired<=1;
        timer_phase &= t->accum<presc_div[clock&7];
        timer_mirror &= reg16(addr+4)==t->counter;
        timer_irq_fields &= !((en|fl)&~0xcc) && !(pr&~0x77);
        timer_active_mode &= !(control&1) || ((clock&8) && t->counter<reg16(addr+2));
        if(compare && (!vector || priority>level)){
            vector=30+4*channel+(compare==2);level=priority;
        }
    }
    bool timer_regs=timer_control&&timer_phase&&timer_mirror&&timer_irq_fields&&timer_active_mode;
    bool timer=timer_mclk && m->rtc_irq_cyc<468750 && timer_regs;
    bool unrelated_asserted=(reg8(0x300270)&reg8(0x300280)&15) ||
        (reg8(0x300277)&reg8(0x300287)&14);
    unsigned active=reg8(0x300276)&reg8(0x300286);
    for(unsigned b=3;b<=5;++b) if((active&(1u<<b)) && (!vector || 4>level)){
        vector=57+b;level=4;
    }
    bool mixed_ok=!unrelated_asserted && vector==m->pending_irq &&
        level==m->pending_level && m->wake_req==(vector!=0);

    const Lcd *l=&m->lcd;
    bool display_bound=l->gram==gram;
    bool display_ok=display_bound && bounded_pos(l->xs)&&bounded_pos(l->xe)&&bounded_pos(l->ys)&&
        bounded_pos(l->ye)&&bounded_pos(l->cx)&&bounded_pos(l->cy)&&l->xs<=l->xe&&l->ys<=l->ye&&
        l->argc>=0&&l->argc<=16&&l->pix_n>=0&&l->pix_n<((l->colmod&15)==5?2:3)&&
        (l->cmd==0x2c?l->argc==0:l->pix_n==0);
    bool flash_active=m->flash_busy||m->flash_state||m->flash_autoselect;
    unsigned slots=0, back=0;
    bool flash_map=m->rom==flash && m->par_base==0 && !m->pg_base &&
        m->ovl.n>=0 && m->ovl.n<=OVL_SLOTS;
    uint32_t blockmask[4]={0};
    for(unsigned i=0;i<4;++i) if(m->pg_blk[i]) flash_map=false;
    for(unsigned i=0;i<OVL_SLOTS;++i){
        uint32_t offset=m->ovl.base[i];
        if(offset==UINT32_MAX)continue;
        ++slots;
        if(i>=(unsigned)m->ovl.n||offset%OVL_SIZE||offset>0x800000-OVL_SIZE||
           m->ovl.mem[i]!=pool+i*OVL_SIZE) {flash_map=false;continue;}
        for(unsigned k=0;k<i;++k)if(m->ovl.base[k]==offset)flash_map=false;
        unsigned block=offset>>16;
        if(block)blockmask[block>>5]|=1u<<(block&31);
    }
    if(memcmp(blockmask,m->ovl_blk,sizeof blockmask)) flash_map=false;
    for(unsigned b=0;b<128;++b){
        bool overlay=(blockmask[b>>5]>>(b&31))&1;
        const uint8_t *page=flash+b*0x10000u;
        if(m->rom_src[b]!=page||m->rom_blk[b]!=((!b||overlay)?NULL:page))flash_map=false;
    }
    for(unsigned off=0;off<0x800000;off+=OVL_SIZE)
        if(memcmp(flash+off,baseline+off,OVL_SIZE))++back;

    // Native validity is only a diagnostic. The tested codec still requires
    // a single generated instruction/handler fixture and exact flash chunks.
    bool fixture_cpu=hard&&m->pc==0x02000104&&m->cycles==8&&m->last_tick==8&&
        !m->wake_at&&m->sp==0x7f00&&m->ttbr==0x02000400&&m->pending_irq==51&&m->pending_level==4;
    const bool fixture_image=false; // The checkpoint only binds its generated image.
    const bool eligible=cpu_boundary&&scheduler_ok&&wrapper_ok&&cpu_width&&!timed&&nfc&&rtc&&timer&&
        !unmodeled_irq&&mixed_ok&&display_ok&&!flash_active&&flash_map&&back<=2&&slots<=2&&fixture_cpu&&fixture_image;
    const char *first=!cpu_boundary?"cpu-boundary":!scheduler_ok||!wrapper_ok?"scheduler":
        !cpu_width?"scheduler-width":timed?"timed-sleep":!nfc?"nfc-transport-or-uart":
        !rtc?"rtc-control":!timer?"timer-profile":unmodeled_irq||!mixed_ok?"unmodeled-irq":
        !display_ok?"display":flash_active||!flash_map?"flash-controller-or-map":
        back>2||slots>2?"flash-capacity":!fixture_cpu?"fixture-cpu-and-handlers":
        "stock-image-not-admitted";
    printf("{\"screen\":\"%s\",\"ms\":%u,\"first\":\"%s\",\"eligible\":%s,"
           "\"cpuBoundary\":%s,\"schedulerRange\":%s,\"counterWidth\":%s,"
           "\"cyclesFit32\":%s,\"lastTickFits32\":%s,\"wakeCounterFits32\":%s,"
           "\"wrapperPhaseRange\":%s,\"wrapperRemaindersNonzero\":%s,\"wrapperExtra\":%s,"
           "\"stackInRam\":%s,\"romVectorRange\":%s,\"hardHalt\":%s,\"timedHalt\":%s,\"activeDeadline\":%s,"
           "\"nfcIdleWithLatch\":%s,\"transportPending\":%s,\"rtcModeCovered\":%s,"
           "\"rtcIrqControlNondefault\":%s,\"rtcStatusNonzero\":%s,\"rtcStoppedOrSetting\":%s,"
           "\"timerProfileCovered\":%s,\"timerMclkMatches\":%s,\"timerRegistersFit\":%s,"
           "\"timerControlFits\":%s,\"timerPhaseFits\":%s,\"timerMirrorMatches\":%s,"
           "\"timerActiveModeFits\":%s,\"timerIrqFieldsFit\":%s,"
           "\"unrelatedIrq\":%s,\"unrelatedIrqAsserted\":%s,\"mixedIrqMatches\":%s,"
           "\"displayLocal\":%s,\"displayFieldsFit\":%s,\"flashBusy\":%s,"
           "\"flashMapFits\":%s,\"overlayLimitFits\":%s,\"backingLimitFits\":%s,"
           "\"fixtureCpuMatches\":%s,\"fixtureImageAccepted\":%s}\n",
           screen,ms,first,flag(eligible),flag(cpu_boundary),flag(scheduler_ok),flag(cpu_width),
           flag(m->cycles<=UINT32_MAX),flag(m->last_tick<=UINT32_MAX),flag(m->wake_at<=UINT32_MAX),
           flag(wrapper_ok),flag(rem_ms||rem_cycles),flag(wrapper_extra),flag(stack_ok),flag(vector_range),
           flag(hard),flag(timed),flag(m->halted&&!m->halt_hard&&m->wake_at>m->cycles),
           flag(nfc),flag(transport),flag(rtc),flag(reg8(0x301904)),flag(reg8(0x301900)),
           flag((reg8(0x301908)&2)||(reg8(0x30190c)&1)),flag(timer),flag(timer_mclk),flag(timer_regs),
           flag(timer_control),flag(timer_phase),flag(timer_mirror),flag(timer_active_mode),flag(timer_irq_fields),
           flag(unmodeled_irq),flag(unrelated_asserted),flag(mixed_ok),flag(display_bound),
           flag(display_ok),flag(flash_active),flag(flash_map),flag(slots<=2),flag(back<=2),
           flag(fixture_cpu),flag(fixture_image));
}

static void advance(unsigned frames) {
    for (unsigned i = 0; i < frames; ++i) pp_web_tama_run(16000);
}

static void press(unsigned key) {
    pp_web_tama_buttons(key); advance(10);
    pp_web_tama_buttons(0); advance(45);
}

static void sample(const char *screen) {
    for (unsigned i = 0; i <= 16; ++i) {
        observe(screen, i * 64);
        if (i < 16) advance(4);
    }
}

int main(void) {
    enum { ROM_BYTES = 0x800000, FRAME_BYTES = 128*128*4 };
    uint8_t *rom = malloc(ROM_BYTES);
    static uint8_t expected[FRAME_BYTES], observed[FRAME_BYTES];
    assert(rom && fread(rom, 1, ROM_BYTES, stdin) == ROM_BYTES &&
           fread(expected, 1, FRAME_BYTES, stdin) == FRAME_BYTES && fgetc(stdin) == EOF);
    baseline=rom;
    assert(pp_web_tama_open(rom, ROM_BYTES, 3));
    advance(224);
    for (unsigned key = 1; key <= 42; ++key) {
        press(2);
        // These observations do not add cycles to the proven setup tape.
        if (key >= 3 && key <= 7) observe("setup-clock", key * 880);
        if (key >= 9 && key <= 31) observe("setup-name", key * 880);
    }
    pp_web_tama_frame(observed);
    bool matched = !memcmp(expected, observed, FRAME_BYTES);
    printf("{\"nativeClockScreenMatched\":%s}\n", flag(matched));
    if (!matched) return 2;
    verify_flash("clock",rom);
    advance(7500); // Fresh guest completes the egg phase through native time.
    static uint8_t previews[4][FRAME_BYTES];
    pp_web_tama_frame(previews[0]);
    for (unsigned i = 0; i < 8; ++i) press(2);
    pp_web_tama_frame(previews[1]);
    press(1); pp_web_tama_frame(previews[2]);
    press(2); pp_web_tama_frame(previews[3]);
    verify_flash("care",rom);
    fflush(stdout);

    free(rom); free(flash); free(m);
}
