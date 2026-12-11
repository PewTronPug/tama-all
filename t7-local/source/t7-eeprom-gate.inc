/* Only the idle EEPROM cursor is carried by the lab slice. START overwrites
   the old shift/bits; current-address read still depends on s_address after
   STOP and power-off. Never flush or normalize a live transaction silently. */
bool t7_lab_eeprom_idle_cursor(uint16_t *cursor)
{
  if (s_state != ST_DISABLED || s_dirty || s_output != 1 ||
      s_last_clk || s_last_data || s_address > EEPROM_MASK) return false;
  *cursor=s_address;
  return true;
}

/* Persistent EEPROM content must be loaded separately before applying the slice.
   This setter is private to the validated lab decoder, not an EEPROM save API. */
void t7_lab_eeprom_apply_idle_cursor(uint16_t cursor) { s_address=cursor; }
