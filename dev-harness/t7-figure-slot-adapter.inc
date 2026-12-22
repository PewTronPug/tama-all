/* Disposable source lab only; appended after the original t7_memory.c.
   Uses the known archived SPI ROM interface, not Friends Bump or game saves. */
#include <stdlib.h>
#include <string.h>
extern void figure_rom_set_active(const unsigned char *, unsigned int);
static uint8_t *lab_figure_owned;
static uint32_t lab_figure_revision=1;

uint32_t t7_lab_figure_revision(void){return lab_figure_revision;}
static bool t7_lab_slot_bus_idle(void){
  const bool powered=(g_cpureg[0x11]&g_cpureg[0x12]&0x10)!=0;
  return !t7_is_friends()&&spi_cs&&spi_rxr==spi_rxw&&!powered&&g_spi_ret==0xff&&
    !spi_trace_armed&&!ir_trace_armed;
}
bool t7_lab_figure_change(uint32_t expected,uint8_t type,const uint8_t *bytes,unsigned len){
  if(expected!=lab_figure_revision||lab_figure_revision==UINT32_MAX||!t7_lab_slot_bus_idle())return false;
  if(type>3||(!type&&(len||bytes))||(type&&(!bytes||!len||len>0x100000u)))return false;
  if(figure_rom_ptr()!=lab_figure_owned||(!lab_figure_owned&&(t7_figure_get()||figure_rom_length())))return false;
  uint8_t *next=NULL;
  if(type){
    next=malloc(len);
    if(!next)return false;
    memcpy(next,bytes,len);
  }
  uint8_t *prior=lab_figure_owned;
  lab_figure_owned=next;
  /* Dormant original transaction fields may contain the **old** pointer.
     CS is high, and the next low CS resets these fields before reading. */
  figure_rom_set_active(next,len);
  t7_figure_set(type);
  lab_figure_revision++;
  free(prior);
  return true;
}
