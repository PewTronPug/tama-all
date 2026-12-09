#include "../third_party/tama/tc.h"
#include <stdlib.h>
#include <string.h>

static Emu *m;
static uint16_t gram[128][128];
static uint8_t pool[OVL_SIZE * OVL_SLOTS];
static uint8_t *flash;
static uint32_t model_id;
static uint64_t rem_cycles;
static uint32_t rem_ms;
static int care_hunger_initialized;
static uint64_t id_call_clock_us, id_call_first_us, id_call_expiry_us;
static uint32_t id_call_last_hz;
static int id_call_step, id_call_active;

static int evict(Emu *e) {
    for (int i = 0; i < e->ovl.n; i++) {
        if (e->ovl.base[i] != 0xffffffffu) {
            memcpy(flash + e->ovl.base[i], e->ovl.mem[i], OVL_SIZE);
            tc_ovl_free(e, i);
            return 1;
        }
    }
    return 0;
}
static int erase(Emu *e, uint32_t b) {
    if (b + 65536 > e->dev.rom_size) return 0;
    memset(flash + b, 255, 65536);
    return 1;
}

int pp_web_tama_open(uint8_t *p, uint32_t n, uint32_t model) {
    if ((n != 0x800000 && n != 0x400000) || model < 1 || model > 6) return 0;
    if ((model == 6) != (n == 0x400000)) return 0;
    m = calloc(1, sizeof(Emu));
    flash = malloc(n);
    if (!m || !flash) return 0;
    model_id = model;
    care_hunger_initialized = 0;
    id_call_clock_us = id_call_first_us = id_call_expiry_us = 0;
    id_call_last_hz = 0;
    id_call_step = id_call_active = 0;
    rem_cycles = 0;
    rem_ms = 0;
    memcpy(flash, p, n);

    // Set the firmware profile before clearing and laying out the machine.
    DeviceProfile d = {0};
    if (model == 6) tc_profile_plus_color(&d);
    else tc_profile_idl(&d);
    if (model == 4) { d.osc3_hz = 18432000; d.nfc_pn512 = false; }
    if (model == 2 || model == 3) { d.osc3_hz = 30000000; d.nfc_pn512 = true; }
    memset(m, 0, sizeof(*m));
    m->dev = d;
    m->rom = flash;
    m->rom_fast = flash;
    m->rom_fast_len = 0;
    m->par_base = d.flash_top_boot ? d.rom_size - 0x10000u : 0;
    tc_rom_linear(m, flash);
    m->lcd.gram = gram;
    for (int i = 0; i < OVL_SLOTS; i++) {
        m->ovl.base[i] = 0xffffffffu;
        m->ovl.mem[i] = pool + (uint32_t)i * OVL_SIZE;
    }
    m->ovl.n = 0;
    m->lcd.xe = 131; m->lcd.ye = 161;
    m->lcd.dx0 = 0; m->lcd.dy0 = 0; m->lcd.dx1 = 127; m->lcd.dy1 = 127;
    m->fw_len = 0; m->fw_lo = 0xffffffffu;
    periph_init(m);
    cpu_reset(m);
    tc_ovl_evict = evict;
    tc_big_erase = erase;
    return 1;
}

static void tama_run_slice(uint32_t us) {
    if (!m) return;
    uint32_t hz = m->cmu.mclk_hz ? m->cmu.mclk_hz : m->dev.osc3_hz;
    uint64_t n = (uint64_t)us * hz + rem_cycles;
    rem_cycles = n % 1000000;
    tc_run(m, m->cycles + n / 1000000);
    rem_ms += us;
    while (rem_ms >= 1000) { periph_rtc_ms(m); rem_ms -= 1000; }
}
void pp_web_tama_run(uint32_t us) {
    if (!m) return;
    if (model_id != 2) { tama_run_slice(us); return; }
    while (us) {
        uint32_t slice = us < 2000u ? us : 2000u;
        tama_run_slice(slice);
        id_call_clock_us += slice;
        uint32_t hz = periph_tone_hz(m);
        if (hz && !id_call_last_hz) {
            if (hz > 1330u && hz < 1460u) {
                id_call_step = 1;
                id_call_first_us = id_call_clock_us;
            } else if (id_call_step && id_call_clock_us - id_call_first_us < 500000u &&
                       hz > 1120u && hz < 1230u) {
                id_call_step = 0;
                id_call_active = 1;
                id_call_expiry_us = id_call_clock_us + 300000000u;
            }
        }
        if (id_call_step && id_call_clock_us - id_call_first_us >= 500000u) id_call_step = 0;
        if (id_call_active && id_call_clock_us >= id_call_expiry_us) id_call_active = 0;
        id_call_last_hz = hz;
        us -= slice;
    }
}
void pp_web_tama_buttons(uint32_t b) {
    if (m) periph_buttons(m, b);
    if (model_id == 2 && (b & 7u)) id_call_active = 0;
}
void pp_web_tama_frame(uint8_t *out) {
    if (!m) return;
    for (int i = 0; i < 16384; i++) {
        uint16_t v = gram[i / 128][i % 128];
        out[i * 4] = ((v >> 11) & 31) * 255 / 31;
        out[i * 4 + 1] = ((v >> 5) & 63) * 255 / 63;
        out[i * 4 + 2] = (v & 31) * 255 / 31;
        out[i * 4 + 3] = 255;
    }
}
uint32_t pp_web_tama_save_size(void) { return m ? m->dev.rom_size : 0; }
void pp_web_tama_save(uint8_t *out) { if (!m) return; while (evict(m)) {} memcpy(out, flash, m->dev.rom_size); }
int pp_web_tama_restore(const uint8_t *p, uint32_t n) {
    if (!m || n != m->dev.rom_size) return 0;
    uint8_t *copy = malloc(n);
    if (!copy) return 0;
    memcpy(copy, p, n);
    free(m); free(flash); m = 0; flash = 0;
    int ok = pp_web_tama_open(copy, n, model_id);
    free(copy);
    return ok;
}
uint32_t pp_web_tama_audio(void) { return m ? periph_tone_hz(m) : 0; }

/* Paramix Studio's firmware-checked care table. Offsets use the game's RAM,
   never the menu graphics or buzzer as a proxy for an attention event. */
typedef struct { uint32_t reset; uint16_t hunger; uint8_t sick_offset; uint8_t selector; uint8_t max_hunger; } CareMap;
static const CareMap care_map[] = {
    {0x00C2F0ECu,0x8125u,0x0Cu,6,4}, /* Plus Color v040 */
    {0x024CA8FEu,0x8221u,0x0Cu,1,4}, /* iD L v050 */
    {0x024CA942u,0x8225u,0x0Cu,1,4}, /* iD L v050 */
    {0x024CAA72u,0x8225u,0x0Cu,1,4}, /* iD L v053 */
    {0x024BD18Au,0x8201u,0x0Cu,1,4}, /* iD L v054 */
    {0x024C14F6u,0x8201u,0x0Cu,1,4}, /* iD L v055 */
    {0x024FDFE6u,0x12ACu,0,4,4},    /* P's */
    {0x024FE1FEu,0x12B0u,0,4,4},    /* P's 2013 */
    {0x024F6256u,0x11A1u,0,3,6},    /* 4U+ */
    {0x024C680Au,0x12A9u,0,3,6},    /* 4U v001 */
};
static uint8_t care_byte(uint16_t address) {
    return address & 0x8000u ? m->dstram[address & 0x7fffu] : m->a0ram[address];
}
uint32_t pp_web_tama_care_profile(void) {
    if (!m) return 0;
    uint32_t reset = mem_read32(m, m->dev.ttbr_reset);
    for (unsigned i = 0; i < sizeof care_map / sizeof care_map[0]; i++)
        if (care_map[i].selector == model_id && care_map[i].reset == reset) return reset;
    return 0;
}
uint32_t pp_web_tama_care(void) {
    if (!m) return 0;
    if (model_id == 2) return id_call_active ? 8u : 0u;
    uint32_t reset = mem_read32(m, m->dev.ttbr_reset);
    for (unsigned i = 0; i < sizeof care_map / sizeof care_map[0]; i++) {
        const CareMap *c = &care_map[i];
        if (c->selector != model_id || c->reset != reset) continue;
        uint32_t result = 0;
        if (c->sick_offset) {
            uint8_t calls = care_byte(c->hunger + 5u);
            if (calls & 1u) result |= 1u; /* verified firmware hunger call */
            if (calls & 2u) result |= 2u; /* verified firmware mood call */
            if (care_byte(c->hunger + c->sick_offset)) result |= 4u;
        } else {
            uint8_t hunger = care_byte(c->hunger);
            if (hunger > 0 && hunger <= c->max_hunger) care_hunger_initialized = 1;
            if (care_hunger_initialized && hunger == 0) result |= 1u;
        }
        return result;
    }
    return 0;
}

/* Read-only diagnostic window used to verify firmware-specific care maps. */
uint32_t pp_web_tama_probe(uint32_t addr) {
    if (!m || addr >= 0x10000u) return 0xffffffffu;
    return care_byte((uint16_t)addr);
}
