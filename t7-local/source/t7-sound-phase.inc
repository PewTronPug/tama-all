/* Lab only: reconstruct guest-visible IRQ deadlines, not host audio samples. */
#define SND_PHASE_MAX (UINT64_C(1)<<40)
static uint64_t snd_lab_get64(const uint8_t *p) {
  uint64_t x=0;for(unsigned i=0;i<8;i++) x|=(uint64_t)p[i]<<(i*8);
  return x;
}
static void snd_lab_put64(uint8_t *p,uint64_t x) {
  for(unsigned i=0;i<8;i++) p[i]=(uint8_t)(x>>(i*8));
}
static bool snd_lab_supported(void) {
#ifdef T7_SND_LAZY
  return false; /* masked scheduling needs separate deadline validation */
#else
  return g_snd_on && !s_cap && !s_syn_on && !s_ev_on && !s_smp_per &&
    s_emu_hz==T7_CLOCK_RATE && s_t1_fast==T7_T1_FAST_HZ;
#endif
}
bool t7_lab_sound_save(uint8_t *out) {
  if (!snd_lab_supported() || g_snd_next<1 || g_snd_next>0x3fffffff) return false;
  uint64_t now=snd_now();
  if(now>(UINT64_MAX>>16)) return false;
  now<<=16;
  uint64_t rem[2]={0,0};
  for(unsigned t=0;t<2;t++) {
    if (!s_run[t]) continue;
    if (s_due[t]<=now || s_due[t]-now>SND_PHASE_MAX) return false;
    rem[t]=s_due[t]-now;
  }
  snd_lab_put64(out,(uint32_t)g_snd_next);
  snd_lab_put64(out+8,rem[0]);snd_lab_put64(out+16,rem[1]);
  return true;
}
bool t7_lab_sound_validate(const uint8_t *in,uint8_t ctrl) {
  if(!snd_lab_supported()) return false;
  uint64_t next=snd_lab_get64(in), r0=snd_lab_get64(in+8), r1=snd_lab_get64(in+16);
  if (!next || next>0x3fffffff || r0>SND_PHASE_MAX || r1>SND_PHASE_MAX ||
      (r0!=0)!=(ctrl>>4==2) || (r1!=0)!=((ctrl&15)==2)) return false;
  uint64_t first=r0&&r1?(r0<r1?r0:r1):r0|r1;
  return !first || next==(first+0xffff)>>16;
}
void t7_lab_sound_apply(const uint8_t *in) {
  /* Zero is a new relative origin. Discard host audio buffers; only the
     guest-visible schedule is claimed here. Future timer writes use this origin. */
  s_base=0;s_span=g_snd_next=(int32_t)snd_lab_get64(in);
  for(unsigned t=0;t<2;t++) {
    s_run[t]=0;
    recalc_timer(t,0);
    s_due[t]=snd_lab_get64(in+8+8*t);
  }
  s_rend=s_pos=0;s_acc=0;
  s_dac=(g_cpureg[0x65]&2)?(int8_t)g_cpureg[0x60]:0;
}
