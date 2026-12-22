/* Pinned upstream NFC peer, driven only by the generated initiator trace.
 * No guest firmware, proprietary pack, filesystem, network, or real RF. */
#include "emu.h"
#include <string.h>
#include <assert.h>
#ifdef NDEBUG
#error Generated diagnostic requires active assertions
#endif
#define EX __attribute__((visibility("default")))
static Emu target;
static NfcPeer phone;
static uint8_t input[64],delivered[272];
static unsigned model,stage,phase,delivered_n,delivered_crc;
enum { IDLE=0, READY=1, PENDING=2, DELIVERED=3, FAILED=4, DONE=5 };
static unsigned fail(void){
 memset(input,0,sizeof input);memset(delivered,0,sizeof delivered);
 phone.out_n=0;phone.out_at=0;phase=FAILED;return 0;
}
void pn512_rf_deliver_ex(Emu *e,const uint8_t *frame,int len,int crc){
 assert(e==&target&&phase==PENDING&&len>0&&len<=272&&(crc==0||crc==1));
 assert(!delivered_n);
 memcpy(delivered,frame,(size_t)len);delivered_n=(unsigned)len;delivered_crc=(unsigned)crc;
}
EX unsigned dep_phone_open(unsigned id){
 if(phase!=IDLE||!(id==1||id==2))return 0;
 const DeviceProfile *d=device_find(id==1?"4u-plain":"4u");
 if(!d||!d->nfc_pn512||d->osc3_hz!=30000000.0)return fail();
 memset(&target,0,sizeof target);memset(&phone,0,sizeof phone);
 target.dev=*d;target.cmu.mclk_hz=d->osc3_hz;target.nfc_vpeer=&phone;
 for(unsigned i=0;i<10;i++)phone.nfcid3[i]=(uint8_t)(0xc0+i);
 phone.nfcid3[9]=(uint8_t)(0xc0+id);
 phone.uid[0]=8;phone.uid[1]=0x51;phone.uid[2]=(uint8_t)(0x50+id);phone.uid[3]=0x53;
 model=id;phase=READY;return id;
}
static bool expected(unsigned n){
 static const uint8_t reqa[]={0x26},anticollision[]={0x93,0x20};
 const uint8_t select[]={0x93,0x70,phone.uid[0],phone.uid[1],phone.uid[2],phone.uid[3],
  (uint8_t)(phone.uid[0]^phone.uid[1]^phone.uid[2]^phone.uid[3])};
 static const uint8_t atr[]={20,0xd4,0,1,2,3,4,5,6,7,8,9,10,0,0,0,0x32,0x46,0x66,0x6d};
 static const uint8_t symm[]={6,0xd4,6,0,0,0},cc[]={6,0xd4,6,1,0x81,0x84};
 static const uint8_t cont[]={13,0xd4,6,2,0x83,4,1,0x10,0x80,0,0,0,0};
 static const uint8_t rr[]={7,0xd4,6,3,0x83,0x44,2};
 static const uint8_t success[]={13,0xd4,6,0,0x83,4,0x13,0x10,0x81,0,0,0,0};
 const uint8_t *frames[]={reqa,anticollision,select,atr,symm,cc,cont,rr,success};
 const unsigned sizes[]={sizeof reqa,sizeof anticollision,sizeof select,sizeof atr,sizeof symm,sizeof cc,sizeof cont,sizeof rr,sizeof success};
 return stage<9&&n==sizes[stage]&&memcmp(input,frames[stage],n)==0;
}
EX uint8_t *dep_phone_input(void){return input;}
EX unsigned dep_phone_request(unsigned turn,unsigned n,unsigned cycle){
 if((phase!=READY&&phase!=DELIVERED)||turn!=stage+1||stage>=9||n>64||
    cycle<target.cycles||cycle>9990000u||!expected(n))return fail();
 delivered_n=delivered_crc=0;memset(delivered,0,sizeof delivered);
 target.cycles=cycle;phase=PENDING;nfcpeer_rf_in(&target,input,(int)n);memset(input,0,sizeof input);
 if(phone.out_at!=target.cycles+9000||phone.out_n<=0||phone.out_n>272||
    phone.frames_in!=turn||phone.frames_out!=stage)return fail();
 return (unsigned)phone.out_n;
}
EX uint8_t *dep_phone_plan(void){return phone.out;}
EX unsigned dep_phone_plan_crc(void){return phase==PENDING?(unsigned)phone.out_crc:2;}
EX unsigned dep_phone_pending_delay(void){return phase==PENDING?(unsigned)(phone.out_at-target.cycles):0;}
EX unsigned dep_phone_advance(unsigned cycle){
 if(phase!=PENDING||cycle<target.cycles||cycle>phone.out_at)return fail();
 target.cycles=cycle;nfcpeer_tick(&target);
 if(phone.out_at)return 1; /* still pending */
 if(delivered_n!=(unsigned)phone.out_n||delivered_crc!=(unsigned)phone.out_crc||
    memcmp(delivered,phone.out,delivered_n)!=0||phone.frames_out!=stage+1)return fail();
 stage++;phase=DELIVERED;return 2;
}
EX uint8_t *dep_phone_delivery(void){return delivered;}
EX unsigned dep_phone_delivery_n(void){return phase==DELIVERED?delivered_n:0;}
EX unsigned dep_phone_finish(void){
 if(phase!=DELIVERED||stage!=9||phone.state!=5||phone.frames_in!=9||phone.frames_out!=9||
    phone.tx_n<=0||phone.tx_sent!=phone.tx_n||phone.out_at)return fail();
 phase=DONE;memset(input,0,sizeof input);memset(delivered,0,sizeof delivered);return model;
}
EX unsigned dep_phone_phase(void){return phase;}
EX void dep_phone_abort(void){(void)fail();}
