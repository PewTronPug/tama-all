/* SYNTHETIC TEST ONLY. Actual archived T7 figure bus and existing checkpoint
 * quiet gate, generated data only. No device firmware, no real figure ROM,
 * no guest execution, no persistent storage and no transfer unlock. */
#ifdef NDEBUG
#error "Generated diagnostic requires active C assertions; compile with -UNDEBUG"
#endif
#include <assert.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include "t7_internal.h"
void figure_rom_set_active(const unsigned char*,unsigned);
void t7_figure_set(uint8_t);
uint8_t t7_figure_get(void);
bool t7_lab_spi_quiet(void);
static void xfer(uint8_t tx,uint8_t rx){
  t7_io_write(0x30b3,tx);
  assert(t7_io_read(0x30b6)==rx);
}
int main(void){
  /* Values invented for this fixture, deliberately not a retail signature. */
  const unsigned char synthetic[]={0x17,0x28,0x39,0x4a};
  assert(t7_lab_spi_quiet());
  assert(t7_figure_get()==0);
  t7_io_write(0x3011,0);
  assert((t7_io_read(0x3012)&0x60)==0);
  t7_figure_set(2);figure_rom_set_active(synthetic,sizeof synthetic);
  assert(!t7_lab_spi_quiet()&&t7_figure_get()==2);
  assert((t7_io_read(0x3012)&0x60)==0x40);
  assert(t7_io_read(0x30b7)&4);
  /* Archived presence model suppresses figure ID when power is asserted. */
  t7_io_write(0x3011,0x10);t7_io_write(0x3012,0x10);
  assert((t7_io_read(0x3012)&0x60)==0);
  t7_io_write(0x3012,0);
  assert((t7_io_read(0x3012)&0x60)==0x40);
  /* Deasserted chip select must not consume data. */
  t7_io_write(0x3016,0x10);
  t7_io_write(0x30b3,0x03);assert(t7_io_read(0x30b6)==0xff);
  t7_io_write(0x3016,0);assert(!t7_lab_spi_quiet());
  xfer(0x03,0);xfer(0,0);xfer(0,0);xfer(1,0);
  xfer(0,0x28);xfer(0,0x39);xfer(0,0x4a);xfer(0,0x00);
  t7_io_write(0x3016,0x10);assert(!t7_lab_spi_quiet());
  /* Remove media, then use a new chip-select edge to ensure stale transaction
   * state is not reused. Host remains responsible for prohibiting slot swap
   * mid-transaction; this fixture does not implement that UI or guest support. */
  t7_figure_set(0);figure_rom_set_active(NULL,0);
  assert(t7_lab_spi_quiet());
  t7_io_write(0x3016,0);assert(!t7_lab_spi_quiet());
  xfer(0x03,0);xfer(0,0);xfer(0,0);xfer(0,0);xfer(0,0xff);
  t7_io_write(0x30b3,0);t7_io_write(0x3016,0x10);
  assert(!t7_lab_spi_quiet()); // outstanding RX FIFO prevents checkpoint.
  assert(t7_io_read(0x30b6)==0xff);assert(t7_lab_spi_quiet());
  puts("SYNTHETIC TEST ONLY: archived T7 figure presence/power, CS, 24-bit flash read, empty/bounds, pending FIFO and quiet-checkpoint gate passed.");
  return 0;
}
