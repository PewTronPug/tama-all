/* Private host endpoint appended after the pinned TC_IRLINK implementation.
   Opaque bytes only; profile-specific native guest readiness, not a protocol. */
enum { LAB_IR_CAP=256, LAB_IR_IDL=12, LAB_IR_PS=13 };
static struct {
  Emu *guest;
  unsigned model, head,tail,count,tx_count;
  bool fault;
  uint8_t rx[LAB_IR_CAP],tx[LAB_IR_CAP];
} lab_ir;
static bool lab_ram_span(const Emu *e,uint32_t a,uint32_t n){
  const DeviceProfile *d=&e->dev;
  return (d->a0ram_size>=n&&a-d->a0ram_base<=d->a0ram_size-n)||
         (d->ivram_size>=n&&a-d->ivram_base<=d->ivram_size-n)||
         (d->dstram_size>=n&&a-d->dstram_base<=d->dstram_size-n);
}
static bool lab_ir_ready(Emu *e){
  // The archived iD L context is advisory for peer detection. Its UART
  // must accept pre-session traffic when IR_TRIG is armed; blocking it
  // until the context becomes state 1 would prevent bootstrap.
  return e&&lab_ir.guest==e&&g_ir.on&&!lab_ir.fault&&IOB(IR_TRIG)&&
    (lab_ir.model==LAB_IR_IDL||ir_session(e)==1);
}
bool lab_ir_endpoint_attach(Emu *e,unsigned model,uint32_t mode,uint32_t ctx){
  if(!e||lab_ir.guest||g_ir.on||e->dev.ir_gpio||e->dev.nfc_pn512||e->dev.osc3_hz!=18432000u||
     (IOB(IR_STAT)&1)||g_ir.tx_ready_at)return false;
  if(model==LAB_IR_PS){if(!mode||ctx||!lab_ram_span(e,mode,1))return false;}
  else if(model==LAB_IR_IDL){if(mode||!ctx||!lab_ram_span(e,ctx,4))return false;}
  else return false;
  lab_ir.guest=e;lab_ir.model=model;tc_ir_setup(mode,ctx);return true;
}
bool lab_ir_endpoint_offer(Emu *e,const uint8_t *src,unsigned n){
  if(!src||!n||n>LAB_IR_CAP-lab_ir.count||!lab_ir_ready(e))return false;
  for(unsigned i=0;i<n;i++){lab_ir.rx[lab_ir.tail]=src[i];lab_ir.tail=(lab_ir.tail+1)%LAB_IR_CAP;}
  lab_ir.count+=n;
  return true;
}
int tc_ir_avail(void){
  if(lab_ir.count&&!lab_ir_ready(lab_ir.guest))lab_ir.fault=true;
  // The archived core can overwrite an unread native RX latch after its
  // 64-byte-cycle deadline. An isolated lossless transfer must quarantine
  // instead; scheduler availability probes before the deadline remain valid.
  Emu *e=lab_ir.guest;
  if(lab_ir.count&&lab_ir_ready(e)&&(e->ioram[IR_STAT-e->dev.io_base]&1u)&&
     e->cycles>=g_ir.rx_next_at+64u*ir_byte_cycles(e))lab_ir.fault=true;
  return !lab_ir.fault&&lab_ir.count!=0;
}
int tc_ir_in(void){
  if(!tc_ir_avail()){lab_ir.fault=true;return 0;}
  const uint8_t b=lab_ir.rx[lab_ir.head];lab_ir.head=(lab_ir.head+1)%LAB_IR_CAP;lab_ir.count--;return b;
}
void tc_ir_out(uint8_t b){
  if(!lab_ir_ready(lab_ir.guest)||lab_ir.tx_count==LAB_IR_CAP){lab_ir.fault=true;return;}
  lab_ir.tx[lab_ir.tx_count++]=b;
}
unsigned lab_ir_endpoint_take(Emu *e,uint8_t *out,unsigned cap){
  if(!out||!lab_ir_ready(e)||g_ir.tx_ready_at||cap<lab_ir.tx_count)return 0;
  const unsigned size=lab_ir.tx_count;
  for(unsigned i=0;i<size;i++)out[i]=lab_ir.tx[i];
  lab_ir.tx_count=0;
  return size;
}
bool lab_ir_endpoint_faulted(const Emu *e){return lab_ir.guest==e&&lab_ir.fault;}
/* Detach discards private endpoint state. Existing guest IRQ/RX registers are
   deliberately not rewritten. A failed transfer must discard its guest. */
bool lab_ir_endpoint_detach(Emu *e){
  if(!e||lab_ir.guest!=e)return false;
  memset(&lab_ir,0,sizeof lab_ir);memset(&g_ir,0,sizeof g_ir);return true;
}
