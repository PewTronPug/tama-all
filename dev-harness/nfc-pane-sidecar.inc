/* Appended only to an independently selected 4U or 4U+ browser sidecar.
 * Pins identity at native constructor, not caller labels or file names. */
#if defined(PANE_4U) == defined(PANE_PLUS)
#error Select one NFC guest pane
#endif
static bool pane_opened,pane_discard;
static bool pane_archive_quiet(void){
 return !g_pn.wr&&!g_pn.tx&&!g_pn.q_n&&!g_pn.fifo_n&&
   !(m->ioram[IR_STAT-m->dev.io_base]&1);
}
EX int nfc_pane_open(void){
 if(pane_opened)return 0;
#ifdef PANE_4U
 pane_opened=lab_open();
#else
 pane_opened=lab_open(14,0x800000u);
#endif
 return pane_opened;
}
EX int nfc_pane_begin(void){
 if(!pane_opened||pane_discard||lab_peer.active||!pane_archive_quiet()||!m->dev.nfc_pn512)return 0;
 const uint32_t previous=lab_peer.turn;
 memset(&lab_peer,0,sizeof lab_peer);lab_peer.turn=previous;
#ifdef NFC_DIAGNOSTIC_PACED_STOCK
 lab_peer.completed=previous;
#endif
 memset(&g_pn_lab,0,sizeof g_pn_lab);g_pn_lab.reg[LAB_COM_IRQ]=LAB_RESET_COM_IRQ;
 lab_peer.active=1;return 1;
}
EX uint8_t *nfc_pane_io(void){return lab_peer.io;}
EX uint32_t nfc_pane_take(void){
 if(!lab_peer.active||lab_peer.fault||!lab_peer.tx_len)return 0;
 const uint8_t n=lab_peer.tx_len;
 memcpy(lab_peer.io,lab_peer.send,n);lab_peer.tx_len=0;lab_peer.delivered=1;
 memset(lab_peer.send,0,sizeof lab_peer.send);
 return n;
}
EX uint32_t nfc_pane_turn(void){return lab_peer.turn;}
#ifndef NFC_DIAGNOSTIC_PACED_STOCK
EX int nfc_pane_offer(uint32_t turn,uint32_t size){
 if(!lab_peer.active||lab_peer.fault||!lab_peer.delivered||turn!=lab_peer.turn||!size||size>sizeof lab_peer.io)return 0;
 if(!lab_pn_supply_generated_rx(lab_peer.io,size))return 0;
 memset(lab_peer.io,0,sizeof lab_peer.io);lab_peer.delivered=0;return 1;
}
#endif
#ifdef NFC_DIAGNOSTIC_PACED_STOCK
/* Disposable reviewed-capture path, not live public core. The JS driver
 * verifies exact capture identity and frame/cycle ownership before each call. */
EX int nfc_pane_offer_paced(uint32_t turn,uint32_t size,uint32_t crc,uint32_t delay){
 if(!lab_peer.active||lab_peer.fault||!lab_peer.delivered||turn!=lab_peer.turn||!size||
    size>272||crc>1||delay>1000000u)return 0;
 if(lab_peer.expected||lab_peer.completed+1u!=turn||!lab_pn_supply_generated_rx_ex(lab_peer.io,size,crc!=0,delay))return 0;
 lab_peer.expected=(uint16_t)(size+(crc?2u:0u));lab_peer.read=0;
 memset(lab_peer.io,0,sizeof lab_peer.io);lab_peer.delivered=0;return 1;
}
EX uint32_t nfc_pane_paced_completed(void){return lab_peer.completed;}
EX uint32_t nfc_pane_paced_consumed(void){return lab_peer.consumed;}
#endif
EX int nfc_pane_finish(void){
#ifdef NFC_DIAGNOSTIC_PACED_STOCK
 if(lab_peer.delivered||lab_peer.expected||lab_peer.completed!=lab_peer.turn)return 0;
#endif
 if(!lab_peer.active||lab_peer.fault||lab_peer.tx_len||g_pn_lab.sending||g_pn_lab.receiving||g_pn_lab.rx_unread||
    g_pn_lab.wr||g_pn_lab.tx||g_pn_lab.q_n||g_pn_lab.fifo_n||g_pn_lab.reg[LAB_COMMAND]!=LAB_IDLE||
    (m->ioram[IR_STAT-m->dev.io_base]&1))return 0;
 lab_peer.active=lab_peer.delivered=0;
 memset(lab_peer.io,0,sizeof lab_peer.io);memset(&g_pn_lab,0,sizeof g_pn_lab);return 1;
}
EX int nfc_pane_abort(void){
 if(!lab_peer.active)return 0;
 memset(&lab_peer,0,sizeof lab_peer);memset(&g_pn_lab,0,sizeof g_pn_lab);pane_discard=true;return 1;
}
EX uint32_t nfc_pane_state(void){return pane_discard||lab_peer.fault?2:lab_peer.active?1:0;}
EX uint32_t nfc_pane_save(void){return pane_opened&&!nfc_pane_state()?lab_save():0;}
EX int nfc_pane_restore(uint32_t len){return pane_opened&&!nfc_pane_state()?lab_restore(len):0;}
