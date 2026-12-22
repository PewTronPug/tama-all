/* Generated exact browser sidecar test only, not a shipping export. */
#ifdef NDEBUG
#error "Generated diagnostic requires active C assertions; compile with -UNDEBUG"
#endif
#include <assert.h>
#include "t7_internal.h"
static void fixture_spi(uint8_t tx,uint8_t expected){
 t7_io_write(0x30b3,tx);
 assert(t7_io_read(0x30b6)==expected);
}
int t7_figure_fixture_lifecycle(void){
 if(!opened){
   // Initial unopened native slot must not reveal or change a revision.
   assert(!t7_figure_revision()&&!t7_figure_insert(1,1,1)&&!t7_figure_eject(1));
   return 0;
 }
 const uint32_t initial=t7_figure_revision();
 figure_input[0]=0x29;assert(!t7_figure_insert(initial,4,1));
 figure_input[0]=0x29;assert(t7_figure_insert(initial,1,1));
 const uint32_t inserted=t7_figure_revision();
 assert(inserted!=initial&&!t7_figure_eject(initial)&&!t7_capture_pair());
 t7_io_write(0x3016,0);
 assert(!t7_figure_eject(inserted));
 fixture_spi(3,0);fixture_spi(0,0);fixture_spi(0,0);fixture_spi(0,0);
 t7_io_write(0x30b3,0); // Original bus has received data not yet consumed.
 t7_io_write(0x3016,0x10); // CS high isn't enough while SPI FIFO is pending.
 assert(!t7_figure_eject(inserted)&&t7_figure_revision()==inserted&&!t7_capture_pair());
 assert(t7_io_read(0x30b6)==0x29);
 t7_io_write(0x3011,0x10);t7_io_write(0x3012,0x10);
 assert(!t7_figure_eject(inserted)&&t7_figure_revision()==inserted);
 t7_io_write(0x3012,0);
 assert(t7_figure_eject(inserted)&&t7_figure_revision()!=inserted);
 // SPI CS writes also feed Port B EEPROM lines. Default input pullups
 // powered the EEPROM; safe slot eject alone is not a safe T7 checkpoint.
 assert(!t7_figure_eject(inserted)&&!t7_capture_pair());
 t7_io_write(0x3015,0x07); // drive EEPROM power/clock/data low
 t7_io_write(0x3016,0x10); // preserve deasserted figure CS
 assert(t7_capture_pair());
 return 1;
}
