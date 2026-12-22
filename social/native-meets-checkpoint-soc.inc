/* Private generated-only T18 SPI checkpoint candidate. Appended to the
 * exact pinned t18soc.c in a temporary build. No stock or wire endpoint. */
static int d2_t18_spi_snapshot(tg18_t *t, uint8_t out[8]) {
    if (!t || !out || t->spi_rxn < 0 || t->spi_rxn > 8) return -1;
    memset(out, 0, 8);
    if (t->spi_rxn) memcpy(out, t->spi_rx, (size_t)t->spi_rxn);
    return t->spi_rxn;
}
int tg18_d2_checkpoint_spi_get(tg18_t *t, uint8_t out[8]) {
    return d2_t18_spi_snapshot(t, out);
}
void tg18_d2_checkpoint_spi_restore(tg18_t *t, const uint8_t in[8], unsigned n) {
    /* Only called after validated exact generated checkpoint; tail canonical. */
    memset(t->spi_rx, 0, sizeof t->spi_rx);
    if (n) memcpy(t->spi_rx, in, n);
    t->spi_rxn = (int)n;
}
int tg18_d2_checkpoint_native_header(tg18_t *t, const uint8_t *bytes, unsigned len) {
    uint32_t h[3];
    if (!t || !bytes || len < 12 || len < tg18_state_size(t)) return 0;
    memcpy(h, bytes, 12);
    return h[0] == ST_MAGIC && h[1] == ST_VERSION && h[2] == st_len();
}
/* Serialized ABI metadata for diagnostic exact comparisons across hosts. */
uint32_t tg18_d2_checkpoint_register_offset(void) {
    return 12u+(uint32_t)sizeof(arm7_state_t)+(uint32_t)(offsetof(tg18_t,regs)-offsetof(tg18_t,st_begin));
}
uint32_t tg18_d2_checkpoint_register_count_offset(void) {
    return 12u+(uint32_t)sizeof(arm7_state_t)+(uint32_t)(offsetof(tg18_t,nreg)-offsetof(tg18_t,st_begin));
}
