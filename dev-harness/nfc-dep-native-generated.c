/* Generated PN512 + exact upstream DEP/LLCP state machine, no retail payload. */
#include "emu.h"
#include <string.h>
static Emu a;
static NfcPeer phone;
static uint64_t id_probe_now_us(void){return 0;} // local Link does not use wall time.
#include "id-ir-local-link.inc"
// Network and external phone target paths trap; only the isolated phone target is exercised.
void link_ir_pc_sample(Emu *e){(void)e;__builtin_trap();}
uint64_t link_now_us(void){return id_probe_now_us();}
void link_close(Link *l){(void)l;__builtin_trap();}
void link_nfc_tx(Link *l,const uint8_t *p,int n){(void)l;(void)p;(void)n;__builtin_trap();}
int link_nfc_rx(Link *l,uint8_t *p,int n){(void)l;(void)p;(void)n;__builtin_trap();}
int link_auto_begin(Link *l,int port){(void)l;(void)port;__builtin_trap();}
int link_auto_poll(Link *l){(void)l;__builtin_trap();}
void link_reset(Link *l){memset(l,0,sizeof *l);l->npeers=2;}
#include <assert.h>
#ifdef NDEBUG
#error Native RF fixture requires active assertions
#endif
static uint8_t host_reply(Emu *e){
 assert(e->nfc.txq_w-e->nfc.txq_r==1);
 return e->nfc.txq[e->nfc.txq_r++%PN512_TXQ_N];
}
static void wr(Emu *e,uint8_t addr,uint8_t value){
 pn512_host_byte(e,addr);pn512_host_byte(e,value);assert(host_reply(e)==addr);
}
static uint8_t rd(Emu *e,uint8_t addr){pn512_host_byte(e,0x80|addr);return host_reply(e);}
static void tick(Emu *e,uint64_t delta){e->cycles+=delta;pn512_ca_tick(e);}
static void init(Emu *e,const DeviceProfile *d,unsigned side){
 memset(e,0,sizeof *e);e->dev=*d;e->cmu.mclk_hz=d->osc3_hz;e->core_id=side;pn512_power_on(e);
 assert(rd(e,0x37)==0x82);
}
/* Native register FIFO transmit, then arm receiver before 300us target delay. */
static int turn(const uint8_t *request,int n,uint8_t *reply,int cap){
 assert(n>0&&n<=64);assert(rd(&a,0x0a)==0);
 wr(&a,0x04,0x7f);
 for(int i=0;i<n;i++)wr(&a,0x09,request[i]);
 uint64_t before=phone.frames_out;
 wr(&a,0x01,0x04);
 assert(rd(&a,0x04)&0x40);
 wr(&a,0x01,0x08);
 assert(phone.out_at>a.cycles);
 uint64_t delay=phone.out_at-a.cycles;
 assert(delay==9000);
 tick(&a,delay-1);assert(phone.frames_out==before&&rd(&a,0x0a)==0);
 tick(&a,1);assert(phone.frames_out==before+1);
 int want=phone.out_n+(phone.out_crc?2:0);
 assert(want<=cap);
 for(int i=0;i<want;i++){
  if(i)tick(&a,1132);
  assert(rd(&a,0x0a)==1);
  reply[i]=rd(&a,0x09);
  if(i+1<want)assert(!(rd(&a,0x04)&0x20));
 }
 assert(rd(&a,0x04)&0x20);
 if(phone.out_crc){
  uint16_t crc=0;for(int i=0;i<want-2;i++){
   crc^=reply[i];for(int bit=0;bit<8;bit++)crc=(uint16_t)((crc>>1)^((crc&1)?0x8408:0));
  }
  assert(reply[want-2]==(uint8_t)crc&&reply[want-1]==(uint8_t)(crc>>8));
 }
 assert(a.nfc.rf_dropped==0);
 return want;
}
static void dep(const uint8_t *p,int n,uint8_t pni,uint8_t *reply,int *size){
 uint8_t frame[64]={0,0xd4,0x06,pni};assert(n+4<=64);
 frame[0]=(uint8_t)(n+4);memcpy(frame+4,p,(size_t)n);
 *size=turn(frame,n+4,reply,272);
 assert(reply[0]+2==*size&&reply[1]==0xd5&&reply[2]==0x07&&reply[3]==pni);
}
__attribute__((visibility("default"))) unsigned nfc_dep_fixture(unsigned model){
 const DeviceProfile *d=device_find(model==1?"4u-plain":model==2?"4u":"invalid");
 if(!d||!(model==1||model==2)||!d->nfc_pn512||d->osc3_hz!=30000000.0)return 0;
 init(&a,d,0);memset(&phone,0,sizeof phone);a.nfc_vpeer=&phone;
 for(unsigned i=0;i<10;i++)phone.nfcid3[i]=(uint8_t)(0xc0+i);
 phone.uid[0]=0x08;phone.uid[1]=0x51;phone.uid[2]=0x52;phone.uid[3]=0x53;
 uint8_t out[272],assembled[512];int n,used=0;
 uint8_t reqa[]={0x26};n=turn(reqa,1,out,sizeof out);assert(n==2&&out[0]==1&&out[1]==1);
 uint8_t ac[]={0x93,0x20};n=turn(ac,2,out,sizeof out);assert(n==5&&memcmp(out,phone.uid,4)==0&&out[4]==(0x08^0x51^0x52^0x53));
 uint8_t select[]={0x93,0x70,0x08,0x51,0x52,0x53,0x58};n=turn(select,7,out,sizeof out);assert(n==3&&out[0]==0x40&&phone.activated);
 uint8_t atr[20]={20,0xd4,0,1,2,3,4,5,6,7,8,9,10,0,0,0,0x32,0x46,0x66,0x6d};
 n=turn(atr,sizeof atr,out,sizeof out);assert(n==40&&out[1]==0xd5&&out[2]==1&&phone.llcp);
 uint8_t symm[]={0,0};dep(symm,2,0,out,&n);assert(n==8&&out[4]==0x11&&out[5]==0x20);
 uint8_t cc[]={0x81,0x84};dep(cc,2,1,out,&n);
 assert(out[4]==0x13&&out[5]==0x20&&out[6]==0&&n==134);memcpy(assembled+used,out+7,(size_t)(n-9));used+=n-9;
 uint8_t cont[]={0x83,0x04,0x01,0x10,0x80,0,0,0,0};dep(cont,sizeof cont,2,out,&n);
 assert(n==134&&out[6]==0x11);memcpy(assembled+used,out+7,(size_t)(n-9));used+=n-9;
 uint8_t rr[]={0x83,0x44,0x02};dep(rr,sizeof rr,3,out,&n);
 assert(out[6]==0x21&&n<134);memcpy(assembled+used,out+7,(size_t)(n-9));used+=n-9;
 assert(used==phone.tx_n&&phone.tx_sent==phone.tx_n);
 assert(assembled[0]==0x10&&assembled[1]==2&&assembled[6]==0xc2);
 unsigned snep=((unsigned)assembled[2]<<24)|((unsigned)assembled[3]<<16)|((unsigned)assembled[4]<<8)|assembled[5];
 assert(snep==(unsigned)(used-6));unsigned type_len=assembled[7];
 assert(type_len==strlen("application/x-tama-synthetic-diagnostic"));
 assert(memcmp(assembled+12,"application/x-tama-synthetic-diagnostic",type_len)==0);
 assert(assembled[8]==0&&assembled[9]==0&&assembled[10]==1&&assembled[11]==44);
 for(int i=0;i<300;i++)assert(assembled[12+type_len+i]==(uint8_t)(i^0xa5));
 uint8_t success[]={0x83,0x04,0x13,0x10,0x81,0,0,0,0};dep(success,sizeof success,0,out,&n);
 assert(n==9&&out[4]==0x13&&out[5]==0x60&&phone.state==5);
 assert(phone.frames_in==9&&phone.frames_out==9&&a.nfc.rf_rcvd==9);
 a.nfc_vpeer=0;memset(&phone,0,sizeof phone);return model;
}
