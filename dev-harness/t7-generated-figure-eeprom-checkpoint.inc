extern bool t7_lab_generated_eeprom_flush_quiet(void);
bool t7_lab_generated_eeprom_before_capture(void){
 uint8_t sound[24];int64_t debt=t7_lab_adapter_debt();
 const uint8_t portb=(uint8_t)~g_cpureg[0x15]|g_cpureg[0x16];
 if(!g_initialised||!g_rom_loaded||(portb&7u)||(g_cpureg[0x11]&g_cpureg[0x12]&0x10u)||!t7_lab_keys_released(g_keys)||debt<0||debt>6||
    !t7_lab_spi_quiet()||!t7_lab_ir_quiet()||!t7_lab_sound_save(sound)||!t7_lab_sound_validate(sound,g_cpureg[0x31]))return false;
 return t7_lab_generated_eeprom_flush_quiet();
}
