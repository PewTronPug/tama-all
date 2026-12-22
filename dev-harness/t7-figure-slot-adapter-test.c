/* Actual archived bus, generated figure data only. No guest firmware. */
#include <assert.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include "t7_internal.h"
extern uint32_t g_t7_static_off;
extern bool t7_lab_spi_quiet(void);
extern bool t7_lab_figure_change(uint32_t,uint8_t,const uint8_t*,unsigned);
extern uint32_t t7_lab_figure_revision(void);
static void xfer(uint8_t tx,uint8_t rx){
  t7_io_write(0x30b3,tx);
  assert(t7_io_read(0x30b6)==rx);
}
static void first(uint8_t expect){
  xfer(3,0);xfer(0,0);xfer(0,0);xfer(0,0);xfer(0,expect);
}
int main(void){
 uint8_t a[]={0x19,0x27}, b[]={0x44,0x63};
 uint32_t empty=t7_lab_figure_revision();
 assert(t7_lab_spi_quiet());
 g_t7_static_off=0x4000; // Original Friends hardware layout identity.
 assert(!t7_lab_figure_change(empty,1,a,sizeof a));
 g_t7_static_off=0;
 assert(!t7_lab_figure_change(empty,255,a,sizeof a));
 t7_io_write(0x3011,0x10);t7_io_write(0x3012,0x10);
 assert(!t7_lab_figure_change(empty,1,a,sizeof a));
 t7_io_write(0x3012,0);
 assert(t7_lab_figure_change(empty,1,a,sizeof a));
 uint32_t inserted=t7_lab_figure_revision();assert(inserted!=empty);
 assert(!t7_lab_spi_quiet()); // Checkpoints are still unavailable with a figure attached.
 assert((t7_io_read(0x3012)&0x60)==0x20);
 a[0]=0x99; // Host owns its own copy; mutation can't alter guest-visible ROM.
 t7_io_write(0x3016,0);
 assert(!t7_lab_figure_change(inserted,2,b,sizeof b));
 first(0x19);xfer(0,0x27);xfer(0,0);
 t7_io_write(0x30b3,0);t7_io_write(0x3016,0x10);
 assert(!t7_lab_figure_change(inserted,2,b,sizeof b));
 assert(t7_io_read(0x30b6)==0); // drain outstanding guest RX
 assert(!t7_lab_figure_change(empty,2,b,sizeof b));
 assert(t7_lab_figure_change(inserted,2,b,sizeof b));
 t7_io_write(0x3016,0);first(0x44);t7_io_write(0x3016,0x10);
 assert(t7_lab_figure_change(t7_lab_figure_revision(),0,NULL,0));
 assert((t7_io_read(0x3012)&0x60)==0);
 assert(t7_lab_spi_quiet());
 t7_io_write(0x3016,0);first(0xff);t7_io_write(0x3016,0x10);
 assert(t7_lab_spi_quiet());
 puts("SYNTHETIC TEST ONLY: original archived Tama-Go SPI; guarded physical slot, owned copied bytes, exact stale/active/Friends veto and quiet checkpoint after explicit ejection.");
}
