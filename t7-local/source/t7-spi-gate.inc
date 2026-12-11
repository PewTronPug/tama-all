/* Ignore dead transaction fields only with CS high and FIFO empty.
   A new CS assertion resets pointer, position, flags and the FIFO. */
bool t7_lab_spi_quiet(void) {
  return spi_cs && spi_rxr==spi_rxw && !g_figure_id && !figure_rom_length() &&
    g_spi_ret==0xff && !spi_trace_armed && !ir_trace_armed;
}
