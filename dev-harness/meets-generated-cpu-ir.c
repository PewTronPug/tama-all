/* Fixed generated ARM7 guests, real archived T18 UART MMIO. No stock firmware. */
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include "t18soc.c"
#define COUNT 24u
#define ROM_N 0x800000u
#define RX_OFFSET 0x500u
#define QN 32u
#define QUANTUM 400u
#define LIMIT 1000u
typedef struct { uint64_t at; uint8_t byte; } event;
typedef struct {
 tg18_t cpu;
 uint8_t *rom,*ram;
 event tx[QN],rx[QN];
 unsigned tr,tw,rr,rw,id,closed;
} lane;
typedef struct {uint8_t *bytes; uint32_t n; uint16_t lcd[128*128];} checkpoint;
static lane *active;
static unsigned faults;
static uint32_t fixed_data(unsigned id,unsigned i){return ((id?0x51u:0xa3u)+7u*i)&255u;}
uint8_t t18_flash_rd(uint32_t a){return active->rom[a&0x7fffff];}
void t18_flash_prog(uint32_t a,uint8_t b){(void)a;(void)b;faults++;}
void t18_flash_erase(uint32_t a,uint32_t n){(void)a;(void)n;faults++;}
static void select_lane(lane *p){
 active=p;t18_sram=p->ram;sfw_p=sfc_p=0;
 for(unsigned i=0;i<128;i++) t18_fblk[i]=p->rom+i*65536;
}
void tg18_link_ir_out(uint8_t b){
 lane *p=active;
 if(p->closed||p->tw-p->tr>=QN){faults++;return;}
 p->tx[p->tw++%QN]=(event){p->cpu.ur_tx_busy_until,b};
}
int tg18_link_ir_in(uint8_t *b){
 lane *p=active;
 if(p->closed||p->rr==p->rw||p->rx[p->rr%QN].at>p->cpu.cpu.cycles)return 0;
 *b=p->rx[p->rr++%QN].byte;return 1;
}
int tg18_link_ir_avail(void){return active->rr!=active->rw;}
static void emit(uint32_t *rom,unsigned *n,uint32_t word){rom[(*n)++]=word;}
static lane *open_lane(unsigned id){
 lane *p=calloc(1,sizeof(*p));if(!p)return 0;
 p->id=id;p->ram=calloc(1,T18_SRAM_SIZE);p->rom=calloc(1,ROM_N);
 if(!p->ram||!p->rom)abort();
 uint32_t *r=(uint32_t*)p->rom;unsigned n=0x48/4;
 // r0 = UART MMIO, r1 = native SRAM result; ARM literal loads from offset 0x30.
 r[0x30/4]=0xc0060000;r[0x34/4]=0xf8000000+RX_OFFSET;r[0x38/4]=0xd03001fc;r[0x3c/4]=0xc0000020;r[0x40/4]=0xd0100030;
 emit(r,&n,0xe51f0020);emit(r,&n,0xe51f1020);
 emit(r,&n,0xe51f4020);emit(r,&n,0xe3a02000);emit(r,&n,0xe5842000); // DMA-clear register, canonical native restore
 emit(r,&n,0xe51f4024);emit(r,&n,0xe5842000);emit(r,&n,0xe5842004);emit(r,&n,0xe5842008); // interrupt mask register keys, native canonical
 emit(r,&n,0xe51f4038);emit(r,&n,0xe3a0605a); // ready, native A button
 emit(r,&n,0xe5943000);emit(r,&n,0xe3130020);emit(r,&n,0x0afffffc);
 emit(r,&n,0xe3a02064); // divisor=100
 emit(r,&n,0xe580200c);
 emit(r,&n,0xe3a02a0a); // 0xa000 receive enable + IRQ
 emit(r,&n,0xe5802008);
 for(unsigned i=0;i<COUNT;i++){
  emit(r,&n,0xe5903010);emit(r,&n,0xe3130901); // TST status 0x4000
  emit(r,&n,0x0afffffc);emit(r,&n,0xe3a03000|fixed_data(id,i));emit(r,&n,0xe5803000);
 }
 for(unsigned i=0;i<COUNT;i++){
  emit(r,&n,0xe5903010);emit(r,&n,0xe3130010); // RX empty
  emit(r,&n,0x1afffffc);emit(r,&n,0xe5903000);emit(r,&n,0xe4c13001);
 }
 emit(r,&n,0xe3a070a5);emit(r,&n,0xeafffffe); // terminal
 select_lane(p);tg18_init(&p->cpu,p->rom,ROM_N);return p;
}
static void close_lane(lane *p){if(!p)return;memset(p->ram,0,T18_SRAM_SIZE);memset(p->rom,0,ROM_N);free(p->ram);free(p->rom);memset(p,0,sizeof(*p));free(p);active=0;}
static int quiet(lane *p){return p->tw==p->tr&&p->rw==p->rr&&p->cpu.ur_rx_w==p->cpu.ur_rx_r&&p->cpu.ur_tx_busy_until<=p->cpu.cpu.cycles;}
static int snap(lane *p,checkpoint *s){
 if(!quiet(p)||p->closed||p->cpu.cpu.r[6]!=0x5a||(p->cpu.cpu.r[7]!=0xa5&&(p->cpu.ur_rx_r||p->cpu.ir_tx_count||p->cpu.buttons)))return 0;
 select_lane(p);unsigned size=tg18_state_size(&p->cpu);s->n=size+T18_SRAM_SIZE+ROM_N;s->bytes=malloc(s->n);if(!s->bytes)abort();
 if(tg18_save_state(&p->cpu,s->bytes,size)!=(int)size)abort();
 memcpy(s->bytes+size,p->ram,T18_SRAM_SIZE);memcpy(s->bytes+size+T18_SRAM_SIZE,p->rom,ROM_N);memcpy(s->lcd,tg18_picture(&p->cpu),sizeof(s->lcd));return 1;
}
static void clear_snap(checkpoint*s){if(s->bytes){memset(s->bytes,0,s->n);free(s->bytes);}memset(s,0,sizeof(*s));}
static int restore_exact(unsigned id,checkpoint *s){
 lane *p=open_lane(id);unsigned size=tg18_state_size(&p->cpu);checkpoint got={0};
 int ok=s->n==size+T18_SRAM_SIZE+ROM_N&&memcmp(p->rom,s->bytes+size+T18_SRAM_SIZE,ROM_N)==0;
 if(ok){memcpy(p->ram,s->bytes+size,T18_SRAM_SIZE);ok=tg18_load_state(&p->cpu,s->bytes,size)==0&&snap(p,&got)&&got.n==s->n&&!memcmp(got.bytes,s->bytes,s->n)&&!memcmp(got.lcd,s->lcd,sizeof(s->lcd));}
 clear_snap(&got);close_lane(p);return ok;
}
static unsigned forward(lane *p,lane*q,uint64_t barrier,unsigned fault,unsigned *count){
 unsigned n=0;
 while(p->tr!=p->tw&&p->tx[p->tr%QN].at<=barrier){
  event e=p->tx[p->tr++%QN];unsigned ix=(*count)++;
  if(ix>=COUNT||e.byte!=fixed_data(p->id,ix)){faults++;break;}
  if(fault==2&&p->id==0&&ix==23)continue; // truncation
  if(fault==1&&p->id==0&&ix==11)e.byte^=1; // designated corruption
  if(q->rw-q->rr>=QN){faults++;break;}
  e.at=barrier+1;q->rx[q->rw++%QN]=e;n++;
 }return n;
}
/* Return fixed proof; no exposed mutable firmware or checkpoint. status:
  1 exact valid; 2 corrupt rejected; 3 truncated/pending quarantine;
  4 interrupted quarantine; 0 invariant failure. */
static uint32_t proof[12];
uint32_t *meets_cpu_ir_result(void){return proof;}
int meets_cpu_ir_prove(unsigned fault){
 memset(proof,0,sizeof(proof));if(fault>3)return 0;faults=0;
 lane *a=open_lane(0),*b=open_lane(1);checkpoint base[2]={{0}},end[2]={{0}},discard={0};unsigned x=0,y=0,round=0,rc=0;
 select_lane(a);tg18_run_cycles(&a->cpu,800);select_lane(b);tg18_run_cycles(&b->cpu,800);
 if(!snap(a,&base[0])||!snap(b,&base[1])||restore_exact(1,&base[0])||restore_exact(0,&base[1]))goto done;
 select_lane(a);tg18_set_buttons(&a->cpu,1);select_lane(b);tg18_set_buttons(&b->cpu,1);
 for(round=1;round<=LIMIT;round++){
  uint64_t at=800+(uint64_t)round*QUANTUM;
  select_lane(a);tg18_run_cycles(&a->cpu,at);select_lane(b);tg18_run_cycles(&b->cpu,at);
  forward(a,b,at,fault,&x);forward(b,a,at,fault,&y);
  if(faults)goto done;
  if(fault==3&&x>=8)break;
  if(a->cpu.cpu.r[7]==0xa5&&b->cpu.cpu.r[7]==0xa5&&quiet(a)&&quiet(b))break;
 }
 proof[0]=round;proof[1]=x;proof[2]=y;proof[3]=(uint32_t)a->cpu.cpu.cycles;proof[4]=(uint32_t)b->cpu.cpu.cycles;
 proof[5]=a->cpu.cpu.r[15];proof[6]=b->cpu.cpu.r[15];proof[7]=a->cpu.ur_rx_r;proof[8]=b->cpu.ur_rx_r;
 if(fault>=2){
  if(fault==2&&round!=LIMIT+1)goto done;
  // A complete session requires both lanes terminal. Never preserve a half-session.
  if(a->cpu.cpu.r[7]==0xa5&&b->cpu.cpu.r[7]==0xa5)goto done;
  a->closed=b->closed=1;
  if(snap(a,&discard)||snap(b,&discard))goto done;
  rc=fault==2?3:4;
 }else{
  if(round>LIMIT||x!=COUNT||y!=COUNT||!snap(a,&end[0])||!snap(b,&end[1]))goto done;
  for(unsigned i=0;i<COUNT;i++){
   if(a->ram[RX_OFFSET+i]!=fixed_data(1,i)||b->ram[RX_OFFSET+i]!=(fixed_data(0,i)^((fault==1&&i==11)?1:0)))goto done;
  }
  if(!restore_exact(0,&end[0])||!restore_exact(1,&end[1])||restore_exact(1,&end[0])||restore_exact(0,&end[1]))goto done;
  proof[9]=1;rc=fault==1?2:1;
 }
 if(!restore_exact(0,&base[0])||!restore_exact(1,&base[1]))rc=0;
 else proof[10]=1;
 // Displaced terminal stays exact after restoring prior baseline.
 if(fault<2&&rc){if(!restore_exact(0,&end[0])||!restore_exact(1,&end[1]))rc=0;else proof[11]=1;}
done:
 close_lane(a);close_lane(b);clear_snap(&base[0]);clear_snap(&base[1]);clear_snap(&end[0]);clear_snap(&end[1]);clear_snap(&discard);
 return rc;
}
#ifndef __wasm__
#include <stdio.h>
int main(void){for(unsigned i=0;i<4;i++){int r=meets_cpu_ir_prove(i);printf("fault=%u rc=%d",i,r);for(unsigned j=0;j<12;j++)printf(" %u",proof[j]);puts("");if(r!=(int)i+1)return 1;}return 0;}
#endif
