/* Detached checkpoint restore is admitted once on a fresh native guest.
 * This is an isolated read-only diagnostic, not a live card/DLC writer.
 * Restored guests can never mount any card again. */
static bool stock_restore_used;
uint32_t web_stock_card_restore_once(uint32_t len){
 if(!ready||!cd||stock_restore_used||stock_ever_mounted||lab_card_readonly_fault||
    sm_cycles()!=0||sm_card_in()||cd->cnt||cd->n||cd->wel||nor_prog_on||nor_wel||
    !len||len>sizeof web_rtc_buffer)return 0;
 stock_restore_used=true;stock_ever_mounted=true;
 if(!web_rtc_install(len)||!stock_card_idle()||sm_card_in()){
   lab_card_readonly_fault=1;return 0;
 }
 return 1;
}
