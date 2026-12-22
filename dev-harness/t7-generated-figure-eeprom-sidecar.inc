/* Generated-only fixed ROM/figure media. No exported raw firmware/media
 * intake or production EEPROM API. The JS test verifies generated exact
 * checkpoint bytes before invoking the original isolated native restore. */
#include "t7-generated-figure-eeprom-program.inc"
extern uint8_t t7_ram_read(uint16_t);
extern const unsigned char *figure_rom_ptr(void);
extern unsigned int figure_rom_length(void);
extern uint32_t t7_lab_generated_eeprom_dirty(void),t7_lab_generated_eeprom_state(void);
extern bool t7_lab_generated_eeprom_before_capture(void);
static unsigned generated_type,generated_fault,generated_stage,generated_keys;
static bool generated_restored,generated_restore_mode;
static const uint8_t *generated_record;
#define LOAD_CODE(t,v) do{code=gen_code_##t##_##v;size=sizeof gen_code_##t##_##v;hash=gen_hash_##t##_##v;}while(0)
int t7_generated_open(unsigned type,unsigned fault,unsigned restore_mode){
 if(opened||type<1||type>3||fault>6||fault==5||restore_mode>1)return 0;
 generated_type=type;generated_fault=fault;generated_restore_mode=restore_mode;
 const uint8_t *code,*hash;unsigned size;
 unsigned variant=fault==3?3:fault==4?4:0;
 if(type==1){generated_record=gen_record_1;if(variant==3)LOAD_CODE(1,3);else if(variant==4)LOAD_CODE(1,4);else LOAD_CODE(1,0);}
 else if(type==2){generated_record=gen_record_2;if(variant==3)LOAD_CODE(2,3);else if(variant==4)LOAD_CODE(2,4);else LOAD_CODE(2,0);}
 else{generated_record=gen_record_3;if(variant==3)LOAD_CODE(3,3);else if(variant==4)LOAD_CODE(3,4);else LOAD_CODE(3,0);}
 memset(rom,0xea,655360);memcpy(rom,code,size);rom[0x3ffc]=0;rom[0x3ffd]=0xc0;memcpy(identity,hash,32);
 return t7_open_local(0,655360);
}
uint32_t t7_generated_revision(void){return t7_figure_revision();}
unsigned t7_generated_marker(void){return t7_ram_read(0x90);}
unsigned t7_generated_dirty(void){return t7_lab_generated_eeprom_dirty();}
unsigned t7_generated_eeprom_state(void){return t7_lab_generated_eeprom_state();}
int t7_generated_insert(uint32_t expected){
 if(generated_stage||generated_restored||generated_restore_mode)return 0;
 memset(figure_input,0xff,0x2000);memcpy(figure_input+0xff8,generated_record,16);
 if(generated_fault==1||generated_fault==2)figure_input[0xff8+6]^=0x80;
 if(generated_fault==2){unsigned sum=0;for(unsigned i=0;i<15;i++)sum+=figure_input[0xff8+i];figure_input[0xff8+15]=(uint8_t)sum;}
 unsigned type=generated_fault==6?generated_type%3+1:generated_type;
 if(!t7_figure_insert(expected,type,0x2000))return 0;
 generated_stage=1;return 1;
}
int t7_generated_media_matches(unsigned absent){
 if(absent)return !t7_figure_get()&&!figure_rom_ptr()&&!figure_rom_length();
 const unsigned char*p=figure_rom_ptr();if(!p||figure_rom_length()!=0x2000)return 0;
 const unsigned type=generated_fault==6?generated_type%3+1:generated_type;
 if(t7_figure_get()!=type)return 0;
 uint8_t expected[16];memcpy(expected,generated_record,16);
 if(generated_fault==1||generated_fault==2)expected[6]^=0x80;
 if(generated_fault==2){unsigned sum=0;for(unsigned i=0;i<15;i++)sum+=expected[i];expected[15]=(uint8_t)sum;}
 for(unsigned i=0;i<0x2000;i++)if(p[i]!=(i>=0xff8&&i<0x1008?expected[i-0xff8]:255))return 0;
 return 1;
}
int t7_generated_eject(uint32_t expected){
 unsigned marker=t7_generated_marker();
 if(generated_stage!=1||generated_keys)return 0;
 /* This generated partial command exercises the actual native slot
  * refusal, not a preemptive marker-only check. */
 if(generated_fault==3&&marker==0)return t7_figure_eject(expected);
 if(!(marker==0xa1||marker==0xe1||marker==0xe2||marker==0xe3)||!t7_generated_media_matches(0))return 0;
 if(!t7_figure_eject(expected))return 0;
 generated_stage=2;return 1;
}
int t7_generated_keys(unsigned mask){
 if(!opened||generated_restored||generated_restore_mode||(mask!=0&&mask!=2&&mask!=4))return 0;
 if(mask==2){if(generated_stage!=2||t7_generated_marker()!=0xa1||generated_keys)return 0;generated_stage=3;}
 if(mask==4){if(generated_stage!=3||t7_generated_marker()!=0xb1||generated_keys)return 0;generated_stage=4;}
 generated_keys=mask;t7_buttons(mask);return 1;
}
int t7_generated_tick(unsigned us){return !generated_restored&&!generated_restore_mode&&t7_tick_microseconds(us);}
int t7_generated_capture(void){
 if(!opened||generated_keys||!t7_lab_generated_eeprom_before_capture())return 0;
 return t7_capture_pair();
}
uint8_t *t7_generated_rtc(void){return t7_checkpoint_buffer();}
uint8_t *t7_generated_battery(void){return t7_checkpoint_eeprom_buffer();}
uint8_t *t7_generated_frame(void){return t7_lcd_rgba();}
int t7_generated_restore(void){
 if(!opened||!generated_restore_mode||generated_restored||generated_stage)return 0;
 generated_restored=true;return t7_restore_pair_once();
}
