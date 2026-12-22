/* GENERATED ONLY. Separate candidate timed air ingress for archived host UART.
 * Modeled Rx/CRC timing informed by exact upstream PN512 native probe; not
 * retail RF, FeliCa/DEP protocol, physical NFC or verified game acceptance. */
enum { LAB_IDLE=0, LAB_TRANSMIT=4, LAB_TRANSCEIVE=12, LAB_RESET=15,
       LAB_FIFO=9, LAB_FIFO_LEVEL=10, LAB_COM_IRQ=4, LAB_ERROR=6,
       LAB_BIT_FRAMING=13, LAB_COMMAND=1, LAB_TX_IRQ=0x40, LAB_RX_IRQ=0x20, LAB_IDLE_IRQ=0x10,
       LAB_OVERFLOW=0x10, LAB_ERR_IRQ=2, LAB_RESET_COM_IRQ=0x14 };
static struct {
 uint8_t reg[64],q[16],fifo[64],fifo_n,q_n,wr,tx,sending,receiving,rx_unread;
#ifdef NFC_GENERATED_DEP_STREAM
 uint8_t air[274];uint16_t air_n,air_r;
#else
 uint8_t air[64],air_n,air_r;
#endif
 uint64_t send_at,now,air_at;
 uint32_t byte_cyc;
} g_pn={.reg={[LAB_COM_IRQ]=LAB_RESET_COM_IRQ}};

static void lab_pn_flush(void){g_pn.fifo_n=0;g_pn.rx_unread=0;g_pn.air_n=g_pn.air_r=0;g_pn.receiving=0;g_pn.reg[LAB_ERROR]&=(uint8_t)~LAB_OVERFLOW;}
static void lab_pn_cancel(void){g_pn.sending=0;g_pn.receiving=0;g_pn.send_at=0;g_pn.air_n=g_pn.air_r=0;g_pn.air_at=0;}
static void lab_pn_start(Emu *e){
 if(g_pn.sending||g_pn.receiving||g_pn.rx_unread||!g_pn.fifo_n||e->cycles>UINT64_MAX-g_pn.fifo_n)return;
 g_pn.sending=1;g_pn.send_at=e->cycles+g_pn.fifo_n;
}
/* Not callable via guest registers; no generated packet is implied by TX. */
/* Native upstream's preset-0 reflected ISO CRC for generated opaque bytes. */
static uint16_t lab_rf_crc(const uint8_t *bytes,size_t len){
 uint16_t crc=0;for(size_t i=0;i<len;i++){crc^=bytes[i];for(unsigned n=0;n<8;n++)crc=(uint16_t)((crc&1)?(crc>>1)^0x8408:crc>>1);}return crc;
}
#ifdef NFC_GENERATED_DEP_STREAM
static bool lab_pn_supply_generated_rx_ex(const uint8_t *bytes,size_t len,bool append_crc,uint32_t delay){
 const size_t count=len+(append_crc?2u:0u);
 if(!bytes||!len||len>272||count>sizeof(g_pn.air)||g_pn.reg[LAB_COMMAND]!=LAB_TRANSCEIVE||
    !g_pn.receiving||g_pn.sending||g_pn.fifo_n||g_pn.rx_unread||g_pn.air_r<g_pn.air_n||!g_pn.byte_cyc||
    delay>1000000u||g_pn.now>UINT64_MAX-delay-count*g_pn.byte_cyc)return false;
 memcpy(g_pn.air,bytes,len);
 if(append_crc){const uint16_t crc=lab_rf_crc(bytes,len);g_pn.air[len]=(uint8_t)crc;g_pn.air[len+1]=(uint8_t)(crc>>8);}
 g_pn.air_n=(uint16_t)count;g_pn.air_r=0;g_pn.air_at=g_pn.now+delay;return true;
}
static bool lab_pn_supply_generated_rx(const uint8_t *bytes,size_t len){return lab_pn_supply_generated_rx_ex(bytes,len,true,0);}
#else
static bool lab_pn_supply_generated_rx(const uint8_t *bytes,size_t len){
 if(!bytes||!len||len>sizeof(g_pn.air)-2||g_pn.reg[LAB_COMMAND]!=LAB_TRANSCEIVE||
    !g_pn.receiving||g_pn.sending||g_pn.fifo_n||g_pn.rx_unread||g_pn.air_r<g_pn.air_n||!g_pn.byte_cyc||
    g_pn.now>UINT64_MAX-(len+2)*g_pn.byte_cyc)return false;
 memcpy(g_pn.air,bytes,len);const uint16_t crc=lab_rf_crc(bytes,len);
 g_pn.air[len]=(uint8_t)crc;g_pn.air[len+1]=(uint8_t)(crc>>8);
 g_pn.air_n=(uint8_t)(len+2);g_pn.air_r=0;g_pn.air_at=g_pn.now;
 return true;
}
#endif
TC_SRAM static void pn_host_byte(Emu *e,uint8_t b){
 uint8_t a=g_pn.wr&63,v;
 if(g_pn.wr){
  g_pn.wr=0;v=b;
  switch(a){
   case LAB_COMMAND:{
    const uint8_t c=v&15;
#ifdef NFC_DIAGNOSTIC_PACED_STOCK
    // Guest-driven reset/idle/retransceive may not silently discard a
    // captured request, planned air bytes, or unread receive FIFO.
    if((c==LAB_RESET||c==LAB_IDLE||c==LAB_TRANSMIT||c==LAB_TRANSCEIVE)&&
       (g_pn.sending||g_pn.receiving||g_pn.rx_unread||lab_peer.tx_len||lab_peer.delivered||lab_peer.expected)){
     lab_peer.fault=1;break;
    }
#endif
    if(c==LAB_RESET){memset(&g_pn,0,sizeof g_pn);g_pn.reg[LAB_COM_IRQ]=LAB_RESET_COM_IRQ;break;}
    if(c==LAB_IDLE||c==LAB_TRANSMIT||c==LAB_TRANSCEIVE){
     lab_pn_cancel();
     g_pn.reg[LAB_COMMAND]=c;
     // Host-issued Idle aborts without setting IdleIRq (table 26).
     if(c==LAB_TRANSMIT)lab_pn_start(e);
    }
    break;
   }
   case LAB_COM_IRQ:
    if(v&128)g_pn.reg[a]|=v&127; else g_pn.reg[a]&=(uint8_t)~v;
    break;
   case LAB_FIFO:
#ifdef NFC_DIAGNOSTIC_PACED_STOCK
    if(g_pn.receiving||g_pn.rx_unread||g_pn.sending){lab_peer.fault=1;break;}
#endif
    if(g_pn.receiving||g_pn.rx_unread)break;
    if(g_pn.fifo_n==64){g_pn.reg[LAB_ERROR]|=LAB_OVERFLOW;g_pn.reg[LAB_COM_IRQ]|=LAB_ERR_IRQ;
#ifdef NFC_DIAGNOSTIC_PACED_STOCK
     lab_peer.fault=1;
#endif
    }
    else if(!g_pn.sending)g_pn.fifo[g_pn.fifo_n++]=v;
    break;
   case LAB_FIFO_LEVEL:
    if(v&128){
#ifdef NFC_DIAGNOSTIC_PACED_STOCK
     if(lab_peer.expected||g_pn.rx_unread||g_pn.receiving||g_pn.sending||lab_peer.tx_len||lab_peer.delivered){lab_peer.fault=1;break;}
#endif
     lab_pn_flush();
    }
    break;
   case LAB_BIT_FRAMING:
    g_pn.reg[a]=v&0x77;
    if((v&128)&&g_pn.reg[LAB_COMMAND]==LAB_TRANSCEIVE)lab_pn_start(e);
    break;
   default:break; // Includes ControlReg.NFCID: no fabricated data.
  }
 }else if(b&128){
  a=b&63;v=g_pn.reg[a];
  if(a==LAB_FIFO){
   v=0;
   if(g_pn.fifo_n&&!g_pn.sending){
    v=g_pn.fifo[0];--g_pn.fifo_n;memmove(g_pn.fifo,g_pn.fifo+1,g_pn.fifo_n);
#ifdef NFC_DIAGNOSTIC_PACED_STOCK
    if(g_pn.rx_unread&&lab_peer.expected){
     if(lab_peer.read>=lab_peer.expected||lab_peer.consumed==UINT32_MAX)lab_peer.fault=1;
     else{
      lab_peer.read++;lab_peer.consumed++;
      if(lab_peer.read==lab_peer.expected){
       if(g_pn.air_r!=g_pn.air_n||g_pn.fifo_n||lab_peer.completed+1u!=lab_peer.turn)lab_peer.fault=1;
       else{lab_peer.completed=lab_peer.turn;lab_peer.expected=lab_peer.read=0;}
      }
     }
    }
#endif
    if(!g_pn.fifo_n)g_pn.rx_unread=0;
   }
  }else if(a==LAB_FIFO_LEVEL)v=g_pn.fifo_n;
  a=v;
 }else{g_pn.wr=(uint8_t)(0x40|b);return;}
 if(g_pn.q_n<sizeof g_pn.q)g_pn.q[g_pn.q_n++]=a;
#ifdef NFC_DIAGNOSTIC_PACED_STOCK
 else{lab_peer.fault=1;g_pn.reg[LAB_ERROR]|=LAB_OVERFLOW;g_pn.reg[LAB_COM_IRQ]|=LAB_ERR_IRQ;}
#endif
 g_pn.tx=1;
}
TC_SRAM static void pn_tick(Emu *e){
 g_pn.now=e->cycles;
 if(!g_pn.air_n||g_pn.air_r==g_pn.air_n)g_pn.byte_cyc=(uint32_t)(((uint64_t)mclk(e)*8u)/212000u);
 if(g_pn.sending&&e->cycles>=g_pn.send_at){
  lab_pn_cancel();
  g_pn.fifo_n=0;
  g_pn.reg[LAB_COM_IRQ]|=LAB_TX_IRQ;
  if(g_pn.reg[LAB_COMMAND]==LAB_TRANSMIT){
   g_pn.reg[LAB_COMMAND]=LAB_IDLE;
   g_pn.reg[LAB_COM_IRQ]|=LAB_IDLE_IRQ;
  }
  else if(g_pn.reg[LAB_COMMAND]==LAB_TRANSCEIVE)g_pn.receiving=1;
 }
 // This modeled reception is paced in the current guest clock, not
 // wall time or a batched host payload. Final IRQ waits for final CRC byte.
 while(g_pn.air_r<g_pn.air_n&&e->cycles>=g_pn.air_at){
  if(g_pn.fifo_n==sizeof(g_pn.fifo)){lab_peer.fault=1;g_pn.reg[LAB_ERROR]|=LAB_OVERFLOW;lab_pn_cancel();break;}
  g_pn.fifo[g_pn.fifo_n++]=g_pn.air[g_pn.air_r++];g_pn.rx_unread=1;
  g_pn.air_at+=g_pn.byte_cyc;
  if(g_pn.air_r==g_pn.air_n){g_pn.reg[LAB_COM_IRQ]|=LAB_RX_IRQ;g_pn.receiving=0;}
 }
 uint8_t f=0;
 if(g_pn.tx){g_pn.tx=0; f=0x20;}
 if(g_pn.q_n&&IOB(IR_TRIG)&&!(IOB(IR_STAT)&1)){
  IOB(IR_RXDATA)=g_pn.q[0];--g_pn.q_n;
  memmove(g_pn.q,g_pn.q+1,g_pn.q_n);IOB(IR_STAT)|=1;f|=0x10;
 }
 if(f){IOB(0x300286)|=f;itc_scan(e);}
}
