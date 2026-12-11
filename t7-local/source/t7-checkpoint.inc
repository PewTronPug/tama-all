/* Lab-only CPU/timer slice. Not a self-contained save; never accept for game resume.
   The caller must bind a locally measured ROM SHA-256. All scalar fields are LE.
   Layout: magic[4], size[4], profile, bank, keys, halt, ROM SHA-256[32],
   PC[2], A/X/Y/SP/P, adapter cycle debt, TBH/video/key phases[4 each], CPUREG/WRAM/DRAM,
   idle EEPROM cursor[2], sound schedule[24], CRC32[4]. Package integrity check is not an authorization mechanism. */
extern uint8_t t7_lab_get_live_p(void);
extern bool t7_lab_eeprom_idle_cursor(uint16_t *);
extern void t7_lab_eeprom_apply_idle_cursor(uint16_t);
extern void t7_lab_set_live_p(uint8_t);
extern bool t7_lab_sound_save(uint8_t *);
extern bool t7_lab_sound_validate(const uint8_t *,uint8_t);
extern void t7_lab_sound_apply(const uint8_t *);
extern int64_t t7_lab_adapter_debt(void);
extern void t7_lab_adapter_apply_debt(uint8_t);
extern bool t7_lab_spi_quiet(void);
extern bool t7_lab_ir_quiet(void);
#define T7_LAB_SLICE_SIZE (64u + T7_CPUREG_SIZE + T7_WRAM_SIZE + T7_DRAM_SIZE + 2u + 24u + 4u)
static uint32_t lab_u32(const uint8_t *p) {
  return p[0] | (uint32_t)p[1]<<8 | (uint32_t)p[2]<<16 | (uint32_t)p[3]<<24;
}
static void lab_put32(uint8_t *p, uint32_t n) {
  for (unsigned i=0;i<4;i++) {p[i]=(uint8_t)n; n>>=8;}
}
static uint32_t lab_crc(const uint8_t *p, size_t n) {
  uint32_t crc=~0u;
  for (size_t i=0;i<n;i++) {
    crc^=p[i];
    for (int j=0;j<8;j++) crc=(crc>>1)^(0xedb88320u&(0u-(crc&1u)));
  }
  return ~crc;
}
/* Native init uses 0xff; t7_set_buttons(0) drives actual released input as 0x0f.
   Keep the exact prior value because the guest can observe upper Port A bits. */
static bool t7_lab_keys_released(uint8_t keys) {return keys==0xff || keys==0x0f;}
unsigned t7_lab_slice_size(void) {return T7_LAB_SLICE_SIZE;}
bool t7_lab_slice_save(uint8_t *out, unsigned n, const uint8_t *rom_sha256) {
  uint16_t cursor;
  if (!g_initialised || !out || !rom_sha256 || n!=T7_LAB_SLICE_SIZE || !g_rom_loaded ||
      !t7_lab_keys_released(g_keys) || !t7_lab_eeprom_idle_cursor(&cursor)) return false;
  int64_t debt=t7_lab_adapter_debt();
  if (debt<0 || debt>6 || !t7_lab_spi_quiet() || !t7_lab_ir_quiet()) return false;
  uint8_t sound[24];
  if (!t7_lab_sound_save(sound) || !t7_lab_sound_validate(sound,g_cpureg[0x31])) return false;
  memcpy(out,"T7L4",4); lab_put32(out+4,n);
  out[8]=t7_is_friends();out[9]=g_rom_bank_id;out[10]=g_keys;out[11]=g_t7_halted;
  memcpy(out+12,rom_sha256,32);
  out[44]=(uint8_t)g_cpu.pc;out[45]=(uint8_t)(g_cpu.pc>>8);
  out[46]=g_cpu.a;out[47]=g_cpu.x;out[48]=g_cpu.y;out[49]=g_cpu.s;
  out[50]=t7_lab_get_live_p();out[51]=(uint8_t)debt;
  lab_put32(out+52,s_tbh_accumulator);lab_put32(out+56,s_video_accumulator);
  lab_put32(out+60,g_t7_keyact);
  memcpy(out+64,g_cpureg,T7_CPUREG_SIZE);
  memcpy(out+64+T7_CPUREG_SIZE,g_wram,T7_WRAM_SIZE);
  memcpy(out+64+T7_CPUREG_SIZE+T7_WRAM_SIZE,g_dram,T7_DRAM_SIZE);
  out[n-30]=(uint8_t)cursor;out[n-29]=(uint8_t)(cursor>>8);
  memcpy(out+n-28,sound,sizeof sound);
  lab_put32(out+n-4,lab_crc(out,n-4));
  return true;
}
bool t7_lab_slice_restore(const uint8_t *in, unsigned n, const uint8_t *rom_sha256) {
  uint16_t cursor;
  if (!g_initialised || !in || !rom_sha256 || n!=T7_LAB_SLICE_SIZE || !g_rom_loaded ||
      !t7_lab_eeprom_idle_cursor(&cursor) || cursor!=0 ||
      in[n-29]>0x0f || memcmp(in,"T7L4",4) || lab_u32(in+4)!=n ||
      in[8]!=t7_is_friends() || in[9]>=g_t7_banks || !t7_lab_keys_released(in[10]) || !t7_lab_keys_released(g_keys) || in[11]>1 ||
      memcmp(in+12,rom_sha256,32) || (in[50]&0x30)!=0x20 || in[51]>6 ||
      !t7_lab_spi_quiet() || !t7_lab_ir_quiet() ||
      lab_u32(in+52)>=TBH_RATE || lab_u32(in+56)>=VIDEO_PERIOD_CYCLES ||
      lab_u32(in+n-4)!=lab_crc(in,n-4) || !t7_lab_sound_validate(in+n-28,in[64+0x31])) return false;
  /* No mutations above this boundary; pointers and IRQ vectors are never loaded. */
  g_cpu.pc=in[44]|(uint16_t)in[45]<<8;
  g_cpu.a=in[46];g_cpu.x=in[47];g_cpu.y=in[48];g_cpu.s=in[49];
  g_cpu.p=in[50];t7_lab_set_live_p(in[50]);
  g_keys=in[10];g_t7_halted=in[11];
  s_tbh_accumulator=lab_u32(in+52);s_video_accumulator=lab_u32(in+56);
  g_t7_keyact=lab_u32(in+60);
  memcpy(g_cpureg,in+64,T7_CPUREG_SIZE);
  memcpy(g_wram,in+64+T7_CPUREG_SIZE,T7_WRAM_SIZE);
  memcpy(g_dram,in+64+T7_CPUREG_SIZE+T7_WRAM_SIZE,T7_DRAM_SIZE);
  g_irq_pending_any=(g_cpureg[0x73] | g_cpureg[0x74])!=0;
  t7_set_rom_bank(in[9]);
  t7_lab_eeprom_apply_idle_cursor(in[n-30]|(uint16_t)in[n-29]<<8);
  t7_lab_sound_apply(in+n-28);
  t7_lab_adapter_apply_debt(in[51]);
  return true;
}
