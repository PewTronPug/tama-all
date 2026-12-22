/* Diagnostic only; no new stock action or real RF claim. */
#ifdef NDEBUG
#error Generated RF pacing build requires active assertions
#endif
EX uint32_t nfc_ix_rf_byte_cycles(void){return ix_ready()?g_pn_lab.byte_cyc:0;}
EX uint32_t nfc_ix_rf_irq(void){return ix_ready()?g_pn_lab.reg[LAB_COM_IRQ]&LAB_RX_IRQ:0;}

#if defined(NFC_GENERATED_DEP_STREAM) && !defined(NFC_DIAGNOSTIC_PACED_STOCK)
EX uint32_t nfc_ix_frame_delay(void){return ix_ready()?(uint32_t)(((uint64_t)mclk(m)*300u)/1000000u):0;}
EX int nfc_ix_offer_air(uint32_t turn,uint32_t size,uint32_t crc){
 if(!ix_ready()||!lab_peer.delivered||turn!=lab_peer.turn||!size||size>272||crc>1)return 0;
 if(!lab_pn_supply_generated_rx_ex(lab_peer.io,size,crc!=0,nfc_ix_frame_delay()))return 0;
 memset(lab_peer.io,0,sizeof lab_peer.io);lab_peer.delivered=0;return 1;
}
#endif

#ifdef NFC_GENERATED_DEP_SESSION
/* Maintain one virtual RF session across completed transceives. Every command
 * goes through the archived UART register path. Refuse early, unread or stale
 * responses; do not reset the peripheral or pane between protocol turns. */
EX int nfc_ix_next_turn(void){
 if(!ix_ready()||!lab_peer.turn||lab_peer.delivered||lab_peer.tx_len||
    g_pn_lab.reg[LAB_COMMAND]!=LAB_TRANSCEIVE||!(g_pn_lab.reg[LAB_COM_IRQ]&LAB_RX_IRQ)||
    !g_pn_lab.air_n||g_pn_lab.air_r!=g_pn_lab.air_n||g_pn_lab.fifo_n||g_pn_lab.rx_unread||
    g_pn_lab.sending||g_pn_lab.receiving||g_pn_lab.q_n||g_pn_lab.wr||g_pn_lab.tx||
    (periph_read8(m,IR_STAT)&1))return 0;
 if(!ix_wr(LAB_COMMAND,LAB_IDLE)||!ix_wr(LAB_COM_IRQ,0x7f)){
  if(ix_ready())nfc_pane_abort();
  return 0;
 }
 return ix_ready()&&g_pn_lab.reg[LAB_COMMAND]==LAB_IDLE&&!(g_pn_lab.reg[LAB_COM_IRQ]&LAB_RX_IRQ);
}
#endif

#ifdef NFC_DIAGNOSTIC_PACED_PROBE
EX int nfc_ix_prepare_checkpoint(void){
 if(!pane_opened||nfc_pane_state()!=0||m->cycles!=0)return 0;
#ifdef PANE_4U
 m->sp=m->dev.a0ram_base+0x100;itc_scan(m);
#endif
 periph_rtc_set(m,1700000000u);
 return 1;
}
EX int nfc_ix_overflow_via_register(uint32_t which){
 if(!ix_ready()||which>1)return 0;
 if(which==0){
  for(unsigned i=0;i<65;i++){
   if(!ix_wr(LAB_FIFO,(uint8_t)i))return 0;
  }
 }else{
  periph_write8(m,IR_TRIG,0);
  for(unsigned i=0;i<17;i++)periph_write8(m,IR_BASE,LAB_COM_IRQ|128);
 }
 return nfc_pane_state()==2&&(g_pn_lab.reg[LAB_ERROR]&LAB_OVERFLOW)!=0;
}
EX int nfc_ix_discard_via_register(uint32_t which){
 if(!ix_ready()||which>2)return 0;
 if(which==0)return ix_wr(LAB_FIFO_LEVEL,0x80);
 return ix_wr(LAB_COMMAND,which==1?LAB_IDLE:LAB_RESET);
}
#endif
