/* Generated-only proof of the actual native EEPROM save boundary.
 * Never flush an active bus; this does not alter production capture. */
bool t7_lab_generated_eeprom_flush_quiet(void){
 if(s_state!=ST_DISABLED||s_output!=1||s_last_clk||s_last_data||s_address>EEPROM_MASK)return false;
 t7_eeprom_flush();return s_dirty==0;
}
uint32_t t7_lab_generated_eeprom_dirty(void){return s_dirty;}
uint32_t t7_lab_generated_eeprom_state(void){return s_state;}
