/* Browser runtime bridge for the regular Tama-Go and Friends launchers.
 * The guest memory is owned by a single emulator instance. The host supplies
 * the selected firmware and owns durable saves; this bridge performs neither
 * file nor network I/O. */
#include <stdint.h>
#include <stdbool.h>
#include "t7.h"
#include "t7_sound.h"
int pp_web_t7_open(uint8_t*,uint32_t);
void pp_web_t7_run(uint32_t);
void pp_web_t7_buttons(uint32_t);
void pp_web_t7_frame(uint8_t*);
void pp_web_t7_battery(uint8_t*);
int pp_web_t7_restore(const uint8_t*,uint32_t);
unsigned t7_lab_slice_size(void);
bool t7_lab_slice_save(uint8_t*,unsigned,const uint8_t*);
bool t7_lab_slice_restore(const uint8_t*,unsigned,const uint8_t*);
static uint8_t rom[786432], lcd[48*31*4], battery[4098];
static uint8_t identity[32],slice[2398];
static bool opened,has_run_or_restored;
uint8_t *t7_identity_buffer(void){return opened?0:identity;}
uint8_t *t7_checkpoint_buffer(void){return opened?slice:0;}
uint8_t *t7_checkpoint_eeprom_buffer(void){return opened?battery:0;}
uint8_t *t7_rom_buffer(void){return opened?0:rom;}
static uint16_t vector(unsigned at){return rom[at]|(uint16_t)rom[at+1]<<8;}
int t7_open_local(unsigned model,unsigned length){
  if(opened||model>1||length!=(model?786432:655360))return 0;
  uint16_t first=vector(0x3ffc),second=vector(0x7ffc);
  uint16_t reset=model?second:first;
  if((model&&first)||reset<0x4000||reset==0xffff)return 0;
  if(!pp_web_t7_open(rom,length)||t7_is_friends()!=model)return 0;
  t7_snd_set_mode(1);
  opened=true;
  return 1;
}
void t7_buttons(unsigned mask){if(opened&&mask<=7){has_run_or_restored=true;pp_web_t7_buttons(mask);}}
int t7_tick_microseconds(unsigned us){
  if(!opened||!us||us>50000)return 0;
  has_run_or_restored=true;pp_web_t7_run(us);return 1;
}
uint8_t *t7_lcd_rgba(void){
  if(!opened)return 0;
  pp_web_t7_frame(lcd);return lcd;
}
uint8_t *t7_native_backup(void){
  if(!opened)return 0;
  has_run_or_restored=true;pp_web_t7_battery(battery);return battery;
}
int t7_capture_pair(void){
  if(!opened||t7_lab_slice_size()!=sizeof slice||!t7_lab_slice_save(slice,sizeof slice,identity))return 0;
  has_run_or_restored=true;
  pp_web_t7_battery(battery);return 1;
}
int t7_restore_pair_once(void){
  if(!opened||has_run_or_restored||t7_lab_slice_size()!=sizeof slice)return 0;
  has_run_or_restored=true;
  /* A failed restore can touch only this unused candidate. Its caller must
     discard this instance altogether, never retry it or attach it to UI. */
  return pp_web_t7_restore(battery,sizeof battery)&&t7_lab_slice_restore(slice,sizeof slice,identity);
}
