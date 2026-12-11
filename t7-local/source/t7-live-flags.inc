/* get the live logical flags, never the lazily synced g_cpu.p. */
uint8_t t7_lab_get_live_p(void) { return pack_p(); }
void t7_lab_set_live_p(uint8_t p) { unpack_p(p); }
bool t7_lab_ir_quiet(void) {
#ifdef T7_LINK
  return false; /* live packet transport is out of scope */
#else
  return !s_ir_rx_pending && !s_ir_tx_pending && !s_ir_bridge_en;
#endif
}
