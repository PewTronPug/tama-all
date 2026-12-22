/* Private optional extension over legacy native T18 save. Generated only;
 * no production exports or save-format alteration. Byte layout (LE):
 * unchanged raw state, then 8-byte magic D2T18CP1, u32 version,
 * u32 trailer size, u32 raw length, u32 RX count, 8 FIFO bytes with
 * zero unused tail, 32-byte fixed generated ROM digest, u32 CRC32.
 * The trailer CRC covers raw and all prior trailer bytes. CRC is
 * corruption detection, not authorization. The host additionally binds
 * owned capture bytes to an exact SHA-256 before invoking native restore. */
extern int tg18_d2_checkpoint_spi_get(tg18_t *, uint8_t out[8]);
extern void tg18_d2_checkpoint_spi_restore(tg18_t *, const uint8_t in[8], unsigned);
extern int tg18_d2_checkpoint_native_header(tg18_t *, const uint8_t *, unsigned);
#define D2_T18_TRAILER 68u
/* Injected by build script from fixed generated CPU program. */
static const uint8_t d2_t18_firmware_sha[32]=D2_T18_FIXED_FIRMWARE_SHA;
/* Exact sparse fixed generated image, not a user-supplied label/hash.
 * Prevent the original generic open() from being used by this candidate
 * to mislabel another 8 MiB ROM. The generated fixture never writes flash. */
static const uint8_t d2_t18_firmware_prefix[]=D2_T18_FIXED_FIRMWARE_PREFIX;
static int d2_t18_generated_rom_matches(void) {
    if(!m||!rom||memcmp(rom,d2_t18_firmware_prefix,sizeof d2_t18_firmware_prefix)) return 0;
    for(size_t i=sizeof d2_t18_firmware_prefix;i<0x800000u;i++) if(rom[i]) return 0;
    return 1;
}
static const uint8_t d2_t18_magic[8]={'D','2','T','1','8','C','P','1'};
static uint32_t d2_t18_u32(const uint8_t *p) {
    return (uint32_t)p[0] | ((uint32_t)p[1]<<8) | ((uint32_t)p[2]<<16) | ((uint32_t)p[3]<<24);
}
static void d2_t18_put32(uint8_t *p,uint32_t x) {
    for(unsigned i=0;i<4;i++) p[i]=(uint8_t)(x>>(i*8));
}
static uint32_t d2_t18_crc(const uint8_t *p, size_t n) {
    uint32_t crc=~0u;
    while(n--){
        crc^=*p++;
        for(unsigned i=0;i<8;i++) crc=(crc>>1)^(0xedb88320u&(0u-(crc&1u)));
    }
    return ~crc;
}
int pp_d2_t18_spi_count(void) {
    uint8_t bytes[8];return tg18_d2_checkpoint_spi_get(m,bytes);
}
uint32_t pp_d2_t18_checkpoint_size(void) {
    return d2_t18_generated_rom_matches() ? pp_web_on_save_size()+D2_T18_TRAILER : 0;
}
int pp_d2_t18_checkpoint_capture(uint8_t *out,unsigned n) {
    uint8_t fifo[8];int count=tg18_d2_checkpoint_spi_get(m,fifo);
    if(!d2_t18_generated_rom_matches()||!out||count<0||n!=pp_d2_t18_checkpoint_size()) return 0;
    unsigned raw=pp_web_on_save_size();uint8_t *p=out+raw;
    pp_web_on_save(out);
    memcpy(p,d2_t18_magic,8);
    d2_t18_put32(p+8,1);d2_t18_put32(p+12,D2_T18_TRAILER);
    d2_t18_put32(p+16,raw);d2_t18_put32(p+20,(unsigned)count);
    memcpy(p+24,fifo,8);memcpy(p+32,d2_t18_firmware_sha,32);
    d2_t18_put32(p+64,d2_t18_crc(out,n-4));return 1;
}
/* Return 1: extension restored; 2: legacy restored, pending FIFO unknown;
 * 0: reject before mutation. The legacy path is deliberately explicit
 * and only accepts a quiet destination. It is not a stock restore API. */
int pp_d2_t18_checkpoint_restore(const uint8_t *in,unsigned n,unsigned allow_legacy) {
    if(!d2_t18_generated_rom_matches()||!in||allow_legacy>1) return 0;
    const unsigned raw=pp_web_on_save_size();
    if(n!=raw && n!=raw+D2_T18_TRAILER) return 0;
    if(!tg18_d2_checkpoint_native_header(m,in,raw)) return 0;
    /* Fixed generated image never mutates flash. Refuse another image
     * or a flash-changing save. Host also verifies exact capture SHA. */
    if(memcmp(in+raw-0x800000u,rom,0x800000u)) return 0;
    if(n==raw){
        uint8_t fifo[8];
        if(!allow_legacy||tg18_d2_checkpoint_spi_get(m,fifo)!=0) return 0;
        if(!pp_web_on_restore(in,raw)) return 0;
        return 2;
    }
    const uint8_t *p=in+raw;const uint32_t count=d2_t18_u32(p+20);
    if(memcmp(p,d2_t18_magic,8)||d2_t18_u32(p+8)!=1||
        d2_t18_u32(p+12)!=D2_T18_TRAILER||d2_t18_u32(p+16)!=raw||
        count>8||memcmp(p+32,d2_t18_firmware_sha,32)) return 0;
    for(unsigned i=count;i<8;i++) if(p[24+i]) return 0;
    if(d2_t18_u32(p+64)!=d2_t18_crc(in,n-4)) return 0;
    /* Existing native loader's only failure conditions were prechecked.
     * Apply omitted FIFO only after the established legacy restore. */
    if(!pp_web_on_restore(in,raw)) return 0;
    tg18_d2_checkpoint_spi_restore(m,p+24,count);return 1;
}
/* Only the standalone generated browser test uses these bounded buffers. */
void *pp_d2_t18_test_alloc(unsigned n) {
    return n>0 && n<=0x1000000u ? malloc(n) : NULL;
}
void pp_d2_t18_test_free(void *p) { free(p); }
