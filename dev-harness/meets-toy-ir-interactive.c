/* Separate disposable single-ended host for the original Paramix T18 UART
 * functions. Generated register scaffold; no CPU, ROM, or app radio code. */
#include <stdint.h>
typedef struct {
 struct {uint64_t cycles;} cpu;
 uint32_t ctrl,divisor,sys_hz,cpu_hz;
 uint64_t ur_next_rx,ur_tx_busy_until,ur_tx_evt,next_event,ir_last_activity;
 unsigned ur_rx_r,ur_rx_w,ir_tx_count;
 uint8_t ur_rx[64];
 int irq;
} tg18_t;
typedef struct {uint64_t cycle;uint8_t byte;} Slot;
typedef struct {Slot slots[32];unsigned head,count;} Queue;
enum {ORIGIN=100000,LIMIT=10000000};
static tg18_t uart;
static Queue tx,rx;
static unsigned state,opened;
static void push(Queue *q,Slot slot){
 if(q->count>=32)__builtin_trap();
 q->slots[(q->head+q->count++)&31]=slot;
}
static Slot pop(Queue *q){
 Slot slot=q->slots[q->head++&31];q->count--;return slot;
}
static uint32_t get_register(tg18_t *t,uint32_t address){
 if(address==0xC0060008u)return t->ctrl;
 if(address==0xC006000Cu)return t->divisor;
 __builtin_trap();
}
#define R(a) get_register(t,a)
#define T18_LINK 1
static int tg18_link_ir_in(uint8_t *b){
 if(!rx.count||rx.slots[rx.head&31].cycle>uart.cpu.cycles)return 0;
 *b=pop(&rx).byte;return 1;
}
static void tg18_link_ir_out(uint8_t b){
 // Existing native callback enqueues immediately, but no host can take
 // that byte before its absolute original UART TX completion cycle.
 push(&tx,(Slot){uart.ur_tx_busy_until,b});
}
static void set_irq(tg18_t *t,unsigned n,int on){if(n!=14)__builtin_trap();t->irq=on;}
#include "meets-toy-ir.inc"

__attribute__((visibility("default"))) int meets_ix_open(void){
 if(opened)return 0;
 uart.cpu.cycles=ORIGIN;opened=1;return 1;
}
static void clear_lines(void){
 uart.ur_next_rx=uart.ur_tx_busy_until=0;
 uart.ur_tx_evt=uart.next_event=UINT64_MAX;
 uart.ur_rx_r=uart.ur_rx_w=uart.ir_tx_count=uart.ir_last_activity=0;
 uart.irq=0;
 tx.head=tx.count=rx.head=rx.count=0;
 for(unsigned n=0;n<32;n++){
  tx.slots[n].cycle=rx.slots[n].cycle=0;tx.slots[n].byte=rx.slots[n].byte=0;
 }
 for(unsigned n=0;n<64;n++)uart.ur_rx[n]=0;
}
__attribute__((visibility("default"))) int meets_ix_connect(void){
 if(!opened||state)return 0;
 clear_lines();
 uart.ctrl=0xA000;
 uart.sys_hz=uart.cpu_hz=24000000u;
 uart.divisor=100;
 state=1;return 1;
}
__attribute__((visibility("default"))) int meets_ix_advance(uint32_t cycles){
 if(state!=1||!cycles||cycles>1000||uart.cpu.cycles+cycles>LIMIT)return 0;
 uart.cpu.cycles+=cycles;ur_feed(&uart);return 1;
}
__attribute__((visibility("default"))) int meets_ix_send(unsigned value){
 if(state!=1||value>255||tx.count>=32||!(ur_status(&uart)&0x4000))return 0;
 ur_tx(&uart,(uint8_t)value);return 1;
}
__attribute__((visibility("default"))) int meets_ix_take(void){
 if(state!=1||!tx.count||tx.slots[tx.head&31].cycle>uart.cpu.cycles)return -1;
 return pop(&tx).byte;
}
__attribute__((visibility("default"))) int meets_ix_offer(unsigned value){
 if(state!=1||value>255||rx.count+(unsigned)ur_rx_count(&uart)>=32)return 0;
 // Host imposes arrivals on an explicit positive cycle advance; this
 // one-cycle eligibility is fixture scheduling, not an IrDA propagation delay.
 push(&rx,(Slot){uart.cpu.cycles+1,(uint8_t)value});
 return 1;
}
__attribute__((visibility("default"))) int meets_ix_read(void){
 if(state!=1)return -1;
 // Corresponds to the archived guest read: poll native RX before and
 // after consuming its actual UART register byte.
 ur_feed(&uart);
 if(!ur_rx_count(&uart))return -1;
 int b=uart.ur_rx[uart.ur_rx_r++&63];
 ur_feed(&uart);return b;
}
__attribute__((visibility("default"))) int meets_ix_disconnect(void){
 if(state!=1)return 0;
 unsigned pending=tx.count||rx.count||ur_rx_count(&uart)||uart.ur_tx_busy_until>uart.cpu.cycles;
 clear_lines();state=pending?2:0;return pending?2:1;
}
__attribute__((visibility("default"))) int meets_ix_state(void){return opened?(int)state:3;}
__attribute__((visibility("default"))) uint64_t meets_ix_cycles(void){return opened?uart.cpu.cycles-ORIGIN:0;}
__attribute__((visibility("default"))) int meets_ix_irq(void){return state==1?uart.irq:0;}
__attribute__((visibility("default"))) void meets_ix_free(void){
 clear_lines();uart.ctrl=0;opened=0;state=0;
}
