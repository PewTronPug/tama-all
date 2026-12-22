/* Isolated Pix Party candidate built against pinned GPL-3.0 Tamacube.
 * No QR payload shortcut, direct scanner state manipulation or stock image
 * injection. The generated-only CPU fixture below is a separate build. */
#include <stdint.h>
#include <stddef.h>
#include <string.h>
#include "pix_internal.h"

#define API(name) __attribute__((visibility("default"))) name
#define STATE_CAP (12u * 1024u * 1024u)
#define RAM_PAGES (48u+64u+1u+2048u)
static uint8_t flash[PIX_FLASH_BYTES], boot[PIX_BOOT_BYTES], ram[RAM_PAGES][4096];
static uint8_t used[RAM_PAGES], state_buf[STATE_CAP];
static uint16_t picture[PIX_W*PIX_H];
static uint32_t state_len, pos;
static int live, fault, booted_once;
static unsigned keys;
static uint32_t advanced;
#ifdef PARTY_CPU_COPY_DIAGNOSTIC
static int generated_cpu_copy, generated_sensor_set;
#ifdef PARTY_QR_COPY_DIAGNOSTIC
static int generated_qr_copy;
#endif
#endif
/* Host-only bounded observation; never part of native guest state. */
#define TRACE_CAP 2048u
typedef struct { uint64_t cycle; uint32_t address,kind; } CapEvent;
static CapEvent trace_events[TRACE_CAP];
static uint32_t trace_count, trace_dropped;
static int trace_active;
void tama_party_cap_trace(uint32_t address,uint32_t kind,uint64_t cycle) {
    if(!trace_active || address<0x40025000u || address>=0x40026000u || kind<1 || kind>3)return;
    if(trace_count==TRACE_CAP){if(trace_dropped!=UINT32_MAX)++trace_dropped;return;}
    trace_events[trace_count++]=(CapEvent){cycle,address,kind};
}
API(int party_trace_start(void)){
    if(!live||fault||trace_active)return 0;
    trace_count=trace_dropped=0;memset(trace_events,0,sizeof trace_events);trace_active=1;return 1;
}
API(uint32_t party_trace_stop(void)){trace_active=0;return trace_count;}
API(uint32_t party_trace_dropped(void)){return trace_dropped;}
API(uint64_t party_trace_field(uint32_t index,uint32_t field)){
    if(trace_active||index>=trace_count||field>2)return UINT64_MAX;
    return field==0?trace_events[index].cycle:field==1?trace_events[index].address:trace_events[index].kind;
}

static uint8_t *flash_page(void *ctx, uint32_t n) {
    (void)ctx; return n < PIX_FLASH_PAGES ? flash + n * 4096u : NULL;
}
static uint8_t *ram_page(void *ctx) {
    (void)ctx; for (uint32_t i=0; i<RAM_PAGES; ++i) {
        if (!used[i]) { used[i]=1; memset(ram[i],0,4096); return ram[i]; }
    } return NULL;
}
static void ram_free(void *ctx,uint8_t *p) {
    (void)ctx; uintptr_t a=(uintptr_t)p, b=(uintptr_t)ram;
    if (a>=b && a-b<sizeof ram && (a-b)%4096u==0) used[(a-b)/4096u]=0;
}
static int start(int64_t seconds) {
    if (booted_once || seconds < 0 || seconds > 4102444800LL) return 0;
    booted_once=1;
    PixHost host={0}; host.flash_page=flash_page;host.ram_page=ram_page;host.ram_free=ram_free;host.audio_rate=48000;
    if (pix_init(&host,boot,seconds)) {fault=1;return 0;}
    pix_natives(0);pix_idle_skips(0);pix_qr_host(0);pix_set_camera(NULL);
    return 1;
}
API(uint32_t party_flash_input(void)) {
#ifdef PARTY_GENERATED_DIAGNOSTIC
    return 0;
#else
    return booted_once ? 0 : (uint32_t)(uintptr_t)flash;
#endif
}
API(int party_boot(int64_t seconds)) {
#ifdef PARTY_GENERATED_DIAGNOSTIC
    (void)seconds;return 0;
#else
    if (!start(seconds)) return 0;
    if (pix_rom()!=PIX_ROM_PARTY) { fault=1; return 0; }
    live=1;return 1;
#endif
}
API(int party_model(void)) {return booted_once?pix_rom():0;}
API(uint32_t party_rom_id(void)) {return booted_once?pix_rom_id():0;}
API(int party_fault(void)) {return fault;}
API(int party_tick(void)) {
    if (!live||fault) return -1;
    int why=pix_frame();++advanced;
    if (why) {fault=1;return why;}
    return 0;
}
API(int party_buttons(uint32_t mask)) {
    if (!live||fault||mask>15) return 0;
    keys=mask;pix_buttons(mask);return 1;
}
API(uint32_t party_picture(void)) {
    if (!live||fault) return 0;
    pix_picture565(picture);return (uint32_t)(uintptr_t)picture;
}
/* CAP control and trigger are hardware registers, not a semantic scanner
 * witness. With a null sensor input, CAP can still complete a frame. */
API(uint64_t party_observe(uint32_t which)) {
    if (!live||fault) return UINT64_MAX;
    switch(which) {
      case 0:return pix_stat(PIX_STAT_CYCLES);
      case 1:return (uint64_t)pix_clock();
      case 2:return (pix_io(0x40025000u)&0x8000u)!=0;
      case 3:return (pix_io(0x40025118u)&1u)!=0;
      case 4:return pix_stat(PIX_STAT_CAMERA_FRAMES);
      case 5:return M.cap.line;
      case 6:return pix_stat(PIX_STAT_RAM_PAGES_LOST);
      case 7:return pix_stat(PIX_STAT_FRAMES);
      case 8:return pix_power()!=0;
      case 9:return M.camera!=NULL;
      case 10:return M.natives!=0 || M.idle_skips!=0;
      default:return UINT64_MAX;
    }
}
static int write_state(void *ctx,const void *data,uint32_t n) {
    (void)ctx; if (n>STATE_CAP-pos) return 1;memcpy(state_buf+pos,data,n);pos+=n;return 0;
}
static int read_state(void *ctx,void *data,uint32_t n) {
    (void)ctx;if (pos>state_len||n>state_len-pos) return 1;memcpy(data,state_buf+pos,n);pos+=n;return 0;
}
API(uint32_t party_state_ptr(void)) {return (uint32_t)(uintptr_t)state_buf;}
API(uint32_t party_state_cap(void)) {return STATE_CAP;}
API(uint32_t party_flash_ptr(void)) {return live&&!fault?(uint32_t)(uintptr_t)flash:0;}
API(uint32_t party_capture(void)) {
    if (!live||fault||keys||M.camera||M.ram_pages_lost||trace_active) return 0;
#ifdef PARTY_CPU_COPY_DIAGNOSTIC
    if (generated_cpu_copy && ((pix_io(0x40025000u)&0x8000u)||(pix_io(0x40025118u)&1u))) return 0;
#endif
    uint32_t n=pix_state_size(); if (!n||n>STATE_CAP) return 0;
    pos=0; if (pix_state_save(write_state,NULL)||pos!=n) {state_len=0;return 0;}
    state_len=pos;return pos;
}
API(int party_restore(uint32_t n)) {
    if (!live||fault||advanced||keys||M.camera||!n||n>STATE_CAP) return 0;
    pos=0;state_len=n;int r=pix_state_load(read_state,NULL);
    if (r||pos!=n) {fault=1; return 0;}
    /* Keep host camera and shortcut state independently locked. */
    pix_natives(0);pix_idle_skips(0);pix_qr_host(0);pix_set_camera(NULL);arm_idle_at(0xffffffffu);
    ++advanced; return 1;
}
/* PixState serializes host addresses, lazy page statistics, and renderer
 * scratch. The upstream loader explicitly retains these on fresh hosts.
 * Expose only fixed layout spans, not arbitrary read/write locations. A
 * caller can compare full flash + guest bytes after normalizing these
 * particular host fields and the raw stream's CRC. */
#define HOST(f) {offsetof(PixState,f),sizeof(((PixState*)0)->f)}
static const struct {uint32_t off,len;} host_fields[]={
    HOST(boot),HOST(pg_prog),HOST(pg_fast),HOST(pg_small),HOST(pg_ram),
    HOST(pg_flash),HOST(flash_dirty),HOST(ram_pages),HOST(flash_loaded),
    HOST(n_lookup),HOST(n_flash_cb),HOST(n_ram_cb),HOST(pic_ppu)
};
#undef HOST
API(uint32_t party_host_span_count(void)){return sizeof host_fields/sizeof host_fields[0];}
API(uint32_t party_host_span_offset(uint32_t n)){
    if(n>=party_host_span_count())return UINT32_MAX;
    return 32u+arm_state_size()+host_fields[n].off;
}
API(uint32_t party_host_span_length(uint32_t n)){
    return n>=party_host_span_count()?0:host_fields[n].len;
}
#ifdef PARTY_GENERATED_DIAGNOSTIC
/* This build cannot boot retail flash via party_boot. It uses only a
 * generated Thumb program to drive the actual CAP registers as a guest. */
static uint8_t camera[CAM_BYTES];
static void put16(uint32_t off,uint16_t v){flash[off]=(uint8_t)v;flash[off+1]=(uint8_t)(v>>8);}
static void put32(uint32_t off,uint32_t v){put16(off,(uint16_t)v);put16(off+2,(uint16_t)(v>>16));}
static void generated(int trace_loop
#ifdef PARTY_CPU_COPY_DIAGNOSTIC
                      , int cpu_copy
#endif
) {
    memset(flash,0,sizeof flash);
    // boot maps flash 0x1000, PC 0x100. Set NVIC vectors to a quiet handler.
    put32(0x1000,0x3007fff0u);put32(0x1004,0x101u);
    for(uint32_t i=2;i<64;i++) put32(0x1000+4*i,0x181u);
    // Thumb: ldr r0 [pc,#28], ldr r1 [pc,#32], str r1,[r0],
    // ldr r1 [pc,#32], str r1,[r0,#4], movs r1,#16,
    // str r1,[r0,#16], ldr r0 [pc,#28], movs r1,#64,
    // str r1,[r0], movs r1,#1, str r1,[r0,#4], b .
    const uint16_t code[]={0x4807,0x4908,0x6001,0x4908,0x6041,0x2110,0x6101,0x4807,0x2140,0x6001,0x2101,0x6041,0xe7fe};
    for(unsigned i=0;i<sizeof code/sizeof code[0];++i)put16(0x1100+2*i,code[i]);
    if(trace_loop){put16(0x1118,0x6842);put16(0x111a,0xe7fd);} /* native CAP trigger read loop */
    put32(0x1120,0x40025000u);put32(0x1124,0x8000u);
    put32(0x1128,0x30000000u);put32(0x112c,0x40025114u);
#ifdef PARTY_CPU_COPY_DIAGNOSTIC
    if(cpu_copy){
        // Same CAP hardware, but 8 lines / 256 bytes. CPU polls the actual
        // native trigger clear, then reads all 64 words and writes a second
        // disjoint guest RAM region. CAP DMA cannot fill the second range.
        const uint16_t copy_code[]={
            0x480c,0x490d,0x6001,0x490d,0x6041,0x2110,0x6101,
            0x480c,0x490c,0x6001,0x2101,0x6041,
            0x6842,0x2a00,0xd1fc, // while trigger bit is set
            0x4807,0x4909,0x2240, // src, dst, 64 words
            0xc808,0xc108,0x3a01,0xd1fb,
            0x4801,0x2100,0x6001,0xe7fe
        };
        for(unsigned i=0;i<sizeof copy_code/sizeof copy_code[0];i++)put16(0x1100+2*i,copy_code[i]);
        put32(0x1134,0x40025000u);put32(0x1138,0x8000u);
        put32(0x113c,0x30000000u);put32(0x1140,0x40025114u);
        put32(0x1144,256u);put32(0x1148,0x30001000u);
    }
#endif
#ifdef PARTY_QR_COPY_DIAGNOSTIC
    if(generated_qr_copy){
        // Actual native linear CAP 320x240 YUYV to 0x30000000; a
        // separate CPU copy of all 38,400 words to disjoint guest RAM.
        const uint16_t words[]={
            0x4800,0x4900,0x6001,0x4900,0x6041,0x4900,0x6101,
            0x4800,0x4900,0x6001,0x2101,0x6041,
            0x6842,0x2a00,0xd1fc,
            0x4800,0x4900,0x4a00,0xc808,0xc108,0x3a01,0xd1fb,
            0x4800,0x2100,0x6001,0xe7fe
        };
        const uint32_t values[]={0x40025000u,0x8000u,0x30000000u,320u,0x40025114u,CAM_BYTES,0x30000000u,0x30040000u,CAM_BYTES/4u,0x40025000u};
        const unsigned indices[]={0,1,3,5,7,8,15,16,17,22};
        const uint32_t pool=0x1134u;
        for(unsigned i=0;i<sizeof words/sizeof words[0];++i)put16(0x1100u+2*i,words[i]);
        for(unsigned i=0;i<sizeof indices/sizeof indices[0];++i){
            uint32_t at=0x1100u+2*indices[i],delta=(pool+4*i-((at+4)&~3u))/4u;
            put16(at,words[indices[i]]|(uint16_t)delta);put32(pool+4*i,values[i]);
        }
    }
#endif
    put16(0x1180,0x4770);
}
API(int party_generated_start(uint32_t with_sensor)) {
#ifdef PARTY_CPU_COPY_DIAGNOSTIC
#ifdef PARTY_QR_COPY_DIAGNOSTIC
    if (booted_once||with_sensor>4) return 0;
    generated_qr_copy=with_sensor==4;
    generated_cpu_copy=with_sensor==3||with_sensor==4;
#else
    if (booted_once||with_sensor>3) return 0;
    generated_cpu_copy=with_sensor==3;
#endif
    generated(with_sensor==2,generated_cpu_copy);
#else
    if (booted_once||with_sensor>2) return 0;
    generated(with_sensor==2);
#endif
    if(!start(1700000000LL)||pix_rom()!=PIX_ROM_UNKNOWN){fault=1;return 0;}
    for(size_t i=0;i<sizeof camera;i++)camera[i]=(uint8_t)(i*17u+3u);
    if(with_sensor==1)pix_set_camera(camera);
    live=1;return 1;
}
API(uint32_t party_generated_check_dma(void)) {
    if(!live||fault)return UINT32_MAX;
    uint8_t b[64];if(arm_read(0x30000000,b,sizeof b))return UINT32_MAX;
    uint32_t count=0;for(unsigned i=0;i<sizeof b;i++)if(b[i]==(uint8_t)(i*17u+3u))++count;
    return count;
}
API(uint32_t party_generated_zero_dma(void)) {
    if(!live||fault)return UINT32_MAX;
    uint8_t b[64];if(arm_read(0x30000000,b,sizeof b))return UINT32_MAX;
    uint32_t count=0;for(unsigned i=0;i<sizeof b;i++)if(!b[i])++count;
    return count;
}
#ifdef PARTY_CPU_COPY_DIAGNOSTIC
API(int party_generated_cpu_sensor(uint32_t variant)) {
    if (!live||fault||!generated_cpu_copy||advanced||generated_sensor_set||M.camera||variant>1)return 0;
    generated_sensor_set=1;
    if(variant==1)camera[128]^=1;
    pix_set_camera(camera); return 1;
}
API(uint32_t party_generated_cpu_copy(uint32_t variant,uint32_t witness)) {
    if(!live||fault||!generated_cpu_copy||variant>2||witness>1)return UINT32_MAX;
    uint8_t b[256];if(arm_read(witness?0x30001000u:0x30000000u,b,sizeof b))return UINT32_MAX;
    uint32_t count=0;
    for(unsigned i=0;i<sizeof b;i++){
        uint8_t expected=variant==1?0:(uint8_t)(i*17u+3u);
        if(variant==2&&i==128)expected^=1;
        if(b[i]==expected)++count;
    }
    return count;
}
#endif
#ifdef PARTY_QR_COPY_DIAGNOSTIC
#include "pix-party-generated-qr-fixture.inc"
static uint8_t party_qr_pixels[CAM_BYTES];
API(int party_generated_qr_sensor(uint32_t damaged)){
    if(!live||fault||!generated_qr_copy||advanced||generated_sensor_set||M.camera||damaged>1)return 0;
    generated_sensor_set=1;
    for(int y=0;y<240;y++)for(int x=0;x<320;x++){
        int row=y>=47?(y-47)/5:-1,col=x>=87?(x-87)/5:-1;
        int finder=damaged&&((row<9&&col<9)||(row<9&&col>=20)||(row>=20&&col<9));
        int dark=row>=0&&row<29&&col>=0&&col<29&&!finder&&party_qr_matrix[row][col]=='1';
        size_t at=(size_t)(y*320+x)*2u;camera[at]=dark?16:235;camera[at+1]=128;
    }
    pix_set_camera(camera);return 1;
}
API(uint32_t party_generated_qr_native_pixels(void)){
    if(!live||fault||!generated_qr_copy||!advanced||M.camera||
       (pix_io(0x40025000u)&0x8000u)||(pix_io(0x40025118u)&1u)||pix_stat(PIX_STAT_CAMERA_FRAMES)!=1)return 0;
    if(arm_read(0x30040000u,party_qr_pixels,CAM_BYTES))return 0;
    return (uint32_t)(uintptr_t)party_qr_pixels;
}
#endif
API(void party_generated_clear(void)){pix_set_camera(NULL);}
#endif
