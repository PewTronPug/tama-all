/* Test-only generated virtual peer over the modeled PN512 subset. Actual
 * archived guest UART MMIO is invoked; there is no guest CPU and no RF. */
static bool ix_ready(void){return pane_opened&&nfc_pane_state()==1;}
static void ix_tick(uint32_t delta){m->cycles+=delta;periph_tick(m,delta);m->last_tick=m->cycles;}
static int ix_reply(void){
 ix_tick(0);
 if(!(periph_read8(m,IR_STAT)&1)){nfc_pane_abort();return -1;}
 return periph_read8(m,IR_RXDATA);
}
static bool ix_wr(uint8_t addr,uint8_t val){
 periph_write8(m,IR_BASE,addr);periph_write8(m,IR_BASE,val);
 if(ix_reply()==addr)return true;
 if(ix_ready())nfc_pane_abort();
 return false;
}
EX int nfc_ix_model(void){
#ifdef PANE_4U
 return 4;
#else
 return 5;
#endif
}
EX int nfc_ix_connect(void){
 if(!nfc_pane_begin())return 0;
 periph_write8(m,IR_TRIG,1);return ix_wr(LAB_COM_IRQ,0x7f);
}
EX int nfc_ix_write(uint32_t value){
 if(!ix_ready()||value>255||g_pn_lab.sending||g_pn_lab.receiving||
    g_pn_lab.rx_unread||lab_peer.tx_len||lab_peer.delivered||
    g_pn_lab.reg[LAB_COMMAND]!=LAB_IDLE||g_pn_lab.fifo_n>=64)return 0;
 return ix_wr(LAB_FIFO,(uint8_t)value);
}
EX int nfc_ix_start(void){
 if(!ix_ready()||g_pn_lab.reg[LAB_COMMAND]!=LAB_IDLE||
    !g_pn_lab.fifo_n||g_pn_lab.sending||g_pn_lab.receiving||
    g_pn_lab.rx_unread||lab_peer.tx_len||lab_peer.delivered)return 0;
 return ix_wr(LAB_COMMAND,LAB_TRANSCEIVE)&&ix_wr(LAB_BIT_FRAMING,128)&&g_pn_lab.sending;
}
EX int nfc_ix_advance(uint32_t cycles){
 if(!ix_ready()||!cycles||cycles>4096||m->cycles>10000000u-cycles)return 0;
 ix_tick(cycles);return ix_ready();
}
EX int nfc_ix_read(void){
 if(!ix_ready()||!g_pn_lab.rx_unread)return -1;
 periph_write8(m,IR_BASE,LAB_FIFO|128);return ix_reply();
}
EX int nfc_ix_finish(void){
 if(!ix_ready()||g_pn_lab.fifo_n||g_pn_lab.sending||g_pn_lab.receiving||
    g_pn_lab.rx_unread||lab_peer.tx_len||lab_peer.delivered||
    g_pn_lab.wr||g_pn_lab.tx||g_pn_lab.q_n||(periph_read8(m,IR_STAT)&1))return 0;
 if(!ix_wr(LAB_COMMAND,LAB_IDLE)||!nfc_pane_finish())return 0;
 periph_write8(m,IR_TRIG,0);return 1;
}
EX int nfc_ix_abort(void){
 if(!nfc_pane_abort())return 0;
 periph_write8(m,IR_TRIG,0);return 1;
}
