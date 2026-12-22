/* Fixed generated ARM7 exercises original archived T18_RADIO SPI peripheral.
 * Never stock firmware, Bluetooth, Station, or arbitrary guest data. */
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include "t18soc.c"
#define ROM_N 0x800000u
#define RX_OFFSET 0x500u
#define COUNT 24u
typedef struct {tg18_t cpu;uint8_t *rom,*ram;uint8_t outgoing[COUNT];unsigned sent,callbacks,fault,closed;} guest;
typedef struct {uint8_t *bytes;uint32_t n;uint16_t lcd[128*128];} checkpoint;
static guest *active;
static unsigned faults;
static uint8_t outbound(unsigned i){return (uint8_t)(0xb3+5*i);}
static uint8_t inbound(unsigned i){return (uint8_t)(0x47+13*i);}
uint8_t t18_flash_rd(uint32_t a){return active->rom[a&0x7fffff];}
void t18_flash_prog(uint32_t a,uint8_t b){(void)a;(void)b;faults++;}
void t18_flash_erase(uint32_t a,uint32_t n){(void)a;(void)n;faults++;}
void tg18_link_ir_out(uint8_t b){(void)b;faults++;} // not toy UART
int tg18_link_ir_in(uint8_t *b){(void)b;return 0;}
int tg18_link_ir_avail(void){return 0;}
void tg18_link_out(const uint8_t*d,int n){
 guest*p=active;
 if(p->closed||p->callbacks||n!=COUNT){faults++;return;}
 p->callbacks++;p->sent=n;memcpy(p->outgoing,d,n);
 for(unsigned i=0;i<COUNT;i++)if(d[i]!=outbound(i))faults++;
}
static void select_guest(guest*p){active=p;t18_sram=p->ram;sfw_p=sfc_p=0;for(unsigned i=0;i<128;i++)t18_fblk[i]=p->rom+i*65536;}
static void emit(uint32_t*r,unsigned*n,uint32_t op){r[(*n)++]=op;}
static void lit(uint32_t*r,unsigned*n,unsigned reg,unsigned address){unsigned pc=*n*4+8;emit(r,n,0xe51f0000|(reg<<12)|(pc-address));}
static void cs(uint32_t*r,unsigned*n,int high){emit(r,n,high?0xe3a03a01:0xe3a03000);emit(r,n,0xe5843000);}
static void spi(uint32_t*r,unsigned*n,unsigned byte,int store){
 emit(r,n,0xe3a03000|byte);emit(r,n,0xe5803008);emit(r,n,0xe5903010); // native TX, RX
 if(store)emit(r,n,0xe4c13001);
}
static void query(uint32_t*r,unsigned*n,unsigned cmd,int pending){
 unsigned start=*n;
 cs(r,n,0);spi(r,n,cmd,0);spi(r,n,0,0);emit(r,n,0xe1a0a003);
 spi(r,n,0,0);emit(r,n,0xe1a0b003);cs(r,n,1);
 if(pending){emit(r,n,0xe19a300b);unsigned at=*n;emit(r,n,0x0a000000|((start-at-2)&0xffffff));}
 emit(r,n,0xe4c1a001);emit(r,n,0xe4c1b001);
}
static void fetch(uint32_t*r,unsigned*n,unsigned count){
 query(r,n,0x09,1);cs(r,n,0);spi(r,n,0x60|count,0);
 for(unsigned i=0;i<count;i++)spi(r,n,0,1);
 cs(r,n,1);
}
static void wait_button(uint32_t*r,unsigned*n,unsigned button,unsigned marker){
 emit(r,n,marker);emit(r,n,0xe5953000);emit(r,n,0xe3130000|button);emit(r,n,0x0afffffc);
}
static guest *open_guest(void){
 guest*p=calloc(1,sizeof(*p));if(!p)abort();p->rom=calloc(1,ROM_N);p->ram=calloc(1,T18_SRAM_SIZE);if(!p->rom||!p->ram)abort();
 uint32_t*r=(uint32_t*)p->rom;unsigned n=0x48/4;
 r[0x24/4]=0xc0080000;r[0x28/4]=0xf8000000+RX_OFFSET;r[0x2c/4]=0xc0000064;r[0x30/4]=0xc0000020;
 r[0x34/4]=0xd03001fc;r[0x38/4]=0xd0100030;
 lit(r,&n,0,0x24);lit(r,&n,1,0x28);lit(r,&n,4,0x2c);lit(r,&n,5,0x30);lit(r,&n,2,0x34);
 emit(r,&n,0xe3a03000);emit(r,&n,0xe5823000);lit(r,&n,2,0x38);
 emit(r,&n,0xe5823000);emit(r,&n,0xe5823004);emit(r,&n,0xe5823008);cs(r,&n,1);
 wait_button(r,&n,0x20,0xe3a0605a); // baseline / A
 cs(r,&n,0);spi(r,&n,0xa2,0);spi(r,&n,0x25,0);spi(r,&n,0x40,0);cs(r,&n,1);
 fetch(r,&n,3);query(r,&n,0x0b,0);
 cs(r,&n,0);spi(r,&n,0xad,0);spi(r,&n,0x22,0);spi(r,&n,COUNT,0);
 for(unsigned i=0;i<11;i++)spi(r,&n,outbound(i),0);
 cs(r,&n,1);wait_button(r,&n,0x40,0xe3a0806b); // exactly13 accumulated message bytes
 cs(r,&n,0);spi(r,&n,0xad,0);
 for(unsigned i=11;i<COUNT;i++)spi(r,&n,outbound(i),0);
 cs(r,&n,1);fetch(r,&n,3);wait_button(r,&n,0x80,0xe3a0907c); // C after real callback/ack
 fetch(r,&n,14);emit(r,&n,0xe3a0c08d); // after first incoming envelope
 fetch(r,&n,14);query(r,&n,0x09,0);
 emit(r,&n,0xe3a070a5);emit(r,&n,0xeafffffe);
 select_guest(p);tg18_init(&p->cpu,p->rom,ROM_N);return p;
}
static void free_guest(guest*p){if(!p)return;memset(p->rom,0,ROM_N);memset(p->ram,0,T18_SRAM_SIZE);free(p->rom);free(p->ram);memset(p,0,sizeof(*p));free(p);active=0;}
static int detached(guest*p){return !p->closed&&!p->cpu.rcs&&!p->cpu.rconn&&!p->cpu.rnmsg&&!p->cpu.rntr&&!p->cpu.rfetch&&!p->cpu.spi_rxn&&rq_empty(&p->cpu);}
static int snap(guest*p,checkpoint*s){
 if(!detached(p)||p->cpu.cpu.r[6]!=0x5a||(p->cpu.cpu.r[7]!=0xa5&&(p->cpu.cpu.r[8]||p->cpu.cpu.r[9]||p->cpu.buttons)))return 0;
 select_guest(p);unsigned n=tg18_state_size(&p->cpu);s->n=n+T18_SRAM_SIZE+ROM_N;s->bytes=malloc(s->n);if(!s->bytes)abort();
 if(tg18_save_state(&p->cpu,s->bytes,n)!=(int)n)abort();
 memcpy(s->bytes+n,p->ram,T18_SRAM_SIZE);memcpy(s->bytes+n+T18_SRAM_SIZE,p->rom,ROM_N);memcpy(s->lcd,tg18_picture(&p->cpu),sizeof(s->lcd));return 1;
}
static void clear_snap(checkpoint*s){if(s->bytes){memset(s->bytes,0,s->n);free(s->bytes);}memset(s,0,sizeof(*s));}
static int restore_exact(checkpoint*s){
 guest*p=open_guest();unsigned n=tg18_state_size(&p->cpu);checkpoint got={0};
 int ok=!p->cpu.rsetup&&!p->cpu.rq_t&&!p->cpu.rq_h&&!p->cpu.rconn&&!p->cpu.rcs&&s->n==n+T18_SRAM_SIZE+ROM_N&&!memcmp(p->rom,s->bytes+n+T18_SRAM_SIZE,ROM_N);
 if(ok){memcpy(p->ram,s->bytes+n,T18_SRAM_SIZE);ok=tg18_load_state(&p->cpu,s->bytes,n)==0&&snap(p,&got)&&got.n==s->n&&!memcmp(got.bytes,s->bytes,s->n)&&!memcmp(got.lcd,s->lcd,sizeof(s->lcd));}
 clear_snap(&got);free_guest(p);return ok;
}
static unsigned proof[16];
uint32_t *meets_cpu_radio_result(void){return proof;}
static uint64_t tick_until(guest*p,unsigned reg,unsigned value,unsigned limit){
 select_guest(p);
 for(unsigned i=0;i<limit;i++){
  if(p->cpu.cpu.r[reg]==value)return p->cpu.cpu.cycles;
  tg18_run_cycles(&p->cpu,p->cpu.cpu.cycles+400);
  if(faults)break;
 }
 return p->cpu.cpu.r[reg]==value?p->cpu.cpu.cycles:0;
}
static int verify_sram(guest*p,unsigned fault,int partial){
 uint8_t expected[46];unsigned n=0;
 expected[n++]=0;expected[n++]=0xc0;expected[n++]=0x21;expected[n++]=0x40;expected[n++]=0;
 expected[n++]=0x80;expected[n++]=0x44; // module ready setup + connected
 expected[n++]=0;expected[n++]=0xc0;expected[n++]=0x26;expected[n++]=0x22;expected[n++]=0;
 for(unsigned chunk=0;chunk<(partial?1u:2u);chunk++){
  expected[n++]=3;expected[n++]=0x80;expected[n++]=0x22;expected[n++]=12;
  for(unsigned i=0;i<12;i++)expected[n++]=inbound(chunk*12+i)^((fault==1&&chunk==0&&i==7)?1:0);
 }
 if(!partial){expected[n++]=0;expected[n++]=0;}
 return p->cpu.cpu.r[1]==0xf8000000+RX_OFFSET+n&&!memcmp(p->ram+RX_OFFSET,expected,n);
}
int meets_cpu_radio_prove(unsigned fault){
 memset(proof,0,sizeof(proof));if(fault>3)return 0;faults=0;
 guest*p=open_guest();checkpoint base={0},end={0},denied={0};int rc=0;
 if(!tick_until(p,6,0x5a,10)||!snap(p,&base))goto done;
 proof[0]=(uint32_t)p->cpu.cpu.cycles;
 tg18_ble_connect(&p->cpu,1);tg18_set_buttons(&p->cpu,1);
 if(!tick_until(p,8,0x6b,100)||p->cpu.rnmsg!=13||p->callbacks||!tg18_ble_ready(&p->cpu)||p->cpu.rcs||p->cpu.spi_rxn)goto done;
 proof[1]=(uint32_t)p->cpu.cpu.cycles;proof[2]=p->cpu.rnmsg;
 if(snap(p,&denied))goto done;
 if(fault==3){p->closed=1;if(snap(p,&denied)||!restore_exact(&base))goto done;proof[13]=1;rc=4;goto done;}
 tg18_set_buttons(&p->cpu,2);
 if(!tick_until(p,9,0x7c,100)||p->callbacks!=1||p->sent!=COUNT||p->cpu.rnmsg||p->cpu.rcs||!rq_empty(&p->cpu)||p->cpu.spi_rxn)goto done;
 proof[3]=(uint32_t)p->cpu.cpu.cycles;proof[4]=p->sent;proof[5]=p->callbacks;
 uint8_t chunk[12],overflow[60]={0};
 for(unsigned j=0;j<(fault==2?1u:2u);j++){
  for(unsigned i=0;i<12;i++)chunk[i]=inbound(j*12+i)^((fault==1&&j==0&&i==7)?1:0);
  if(!tg18_ble_from_phone(&p->cpu,chunk,12))goto done;
 }
 if(tg18_ble_from_phone(&p->cpu,overflow,60))goto done;
 proof[6]=(uint16_t)(p->cpu.rq_t-p->cpu.rq_h);proof[7]=1;
 tg18_set_buttons(&p->cpu,4);
 if(fault==2){
  if(!tick_until(p,12,0x8d,100)||!verify_sram(p,fault,1))goto done;
  if(tick_until(p,7,0xa5,60)||!rq_empty(&p->cpu)||p->cpu.cpu.r[1]!=0xf8000000+RX_OFFSET+28)goto done;
  proof[8]=(uint32_t)p->cpu.cpu.cycles;proof[9]=12;proof[10]=p->cpu.cpu.r[15];
  p->closed=1;if(snap(p,&denied)||!restore_exact(&base))goto done;proof[13]=1;rc=3;goto done;
 }
 if(!tick_until(p,7,0xa5,100)||!verify_sram(p,fault,0)||!rq_empty(&p->cpu)||p->cpu.rnmsg||p->cpu.spi_rxn||p->cpu.rcs)goto done;
 proof[8]=(uint32_t)p->cpu.cpu.cycles;proof[9]=24;proof[10]=p->cpu.cpu.r[15];proof[11]=p->ram[RX_OFFSET+12+4+7];proof[15]=p->cpu.ur_rx_r+p->cpu.ir_tx_count;
 tg18_ble_connect(&p->cpu,0);tg18_set_buttons(&p->cpu,0);
 if(!snap(p,&end)||!restore_exact(&end))goto done;
 proof[12]=1;
 if(!restore_exact(&base))goto done;
 proof[13]=1;
 if(!restore_exact(&end))goto done;
 proof[14]=1;rc=fault==1?2:1;
done:
 free_guest(p);clear_snap(&base);clear_snap(&end);clear_snap(&denied);return faults?0:rc;
}
#ifndef __wasm__
#include <stdio.h>
int main(void){for(unsigned i=0;i<4;i++){int r=meets_cpu_radio_prove(i);printf("fault=%u rc=%d",i,r);for(unsigned j=0;j<16;j++)printf(" %u",proof[j]);puts("");if(r!=(int)i+1)return 1;}return 0;}
#endif
