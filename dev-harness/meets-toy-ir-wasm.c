/* Test-only host for the exact pinned Paramix T18 UART section.
 * Two generated endpoints, no CPU, ROM, product identities, or app radio. */
#include <stdint.h>
#include <stddef.h>

typedef struct {
    struct { uint64_t cycles; } cpu;
    uint32_t ctrl, divisor, sys_hz, cpu_hz;
    uint64_t ur_next_rx, ur_tx_busy_until, ur_tx_evt, next_event, ir_last_activity;
    unsigned ur_rx_r, ur_rx_w, ir_tx_count;
    uint8_t ur_rx[64];
    int irq;
} tg18_t;
typedef struct { uint64_t at; uint8_t value; } Byte;
typedef struct { Byte bytes[32]; unsigned read, count; } Queue;
static tg18_t sides[2];
static Queue emitted[2], arrived[2];
static unsigned side, active;

static int qput(Queue *q, Byte b) {
    if (q->count>=32) return 0;
    q->bytes[(q->read+q->count++) & 31]=b;
    return 1;
}
static Byte qtake(Queue *q) {
    Byte b=q->bytes[q->read++ & 31];
    q->count--;
    return b;
}

static uint32_t get_register(tg18_t *t, uint32_t addr) {
    if (addr==0xC0060008u) return t->ctrl;
    if (addr==0xC006000Cu) return t->divisor;
    __builtin_trap();
}
#define R(a) get_register(t,a)
#define T18_LINK 1
static int tg18_link_ir_in(uint8_t *b) {
    Queue *q=&arrived[side];
    if (!q->count || q->bytes[q->read & 31].at > sides[side].cpu.cycles) return 0;
    *b=qtake(q).value;
    return 1;
}
static void tg18_link_ir_out(uint8_t b) {
    // Original ur_tx sets this deadline before calling the platform output.
    if (!qput(&emitted[side],(Byte){sides[side].ur_tx_busy_until,b})) __builtin_trap();
}
static void set_irq(tg18_t *t, unsigned n, int on) {
    if (n!=14) __builtin_trap();
    t->irq=on;
}
#include "meets-toy-ir.inc"

__attribute__((visibility("default"))) int meets_ir_reset(void) {
    for (unsigned n=0;n<2;n++) {
        tg18_t *t=&sides[n];
        t->cpu.cycles=100000;
        t->ctrl=0xA000; // receive enabled, with RX-ready IRQ.
        t->sys_hz=t->cpu_hz=24000000;
        t->divisor=100;
        t->ur_next_rx=t->ur_tx_busy_until=0;
        t->ur_tx_evt=t->next_event=UINT64_MAX;
        t->ir_last_activity=t->ur_rx_r=t->ur_rx_w=t->ir_tx_count=0;
        t->irq=0;
        for(unsigned i=0;i<64;i++)t->ur_rx[i]=0;
        emitted[n].read=emitted[n].count=arrived[n].read=arrived[n].count=0;
        for(unsigned i=0;i<32;i++) {
            emitted[n].bytes[i].at=arrived[n].bytes[i].at=0;
            emitted[n].bytes[i].value=arrived[n].bytes[i].value=0;
        }
    }
    active=1;
    return 1;
}
__attribute__((visibility("default"))) int meets_ir_advance(uint32_t time) {
    if (!active || time<sides[0].cpu.cycles || time>1000000 ||
        time-sides[0].cpu.cycles>1000) return 0;
    // Only the host crosses sides, at completed TX and with bounded space.
    for (side=0;side<2;side++) {
        Queue *q=&emitted[side], *peer=&arrived[side^1u];
        while(q->count && peer->count<32 && q->bytes[q->read&31].at<=time)
            if(!qput(peer,qtake(q))) __builtin_trap();
    }
    for (side=0;side<2;side++) {
        sides[side].cpu.cycles=time;
        ur_feed(&sides[side]);
    }
    return 1;
}
__attribute__((visibility("default"))) int meets_ir_send(unsigned n,unsigned byte) {
    if (!active || n>1 || byte>255 || emitted[n].count>=32 || !(ur_status(&sides[n])&0x4000)) return 0;
    side=n;
    ur_tx(&sides[side],(uint8_t)byte);
    return 1;
}
__attribute__((visibility("default"))) int meets_ir_receive(unsigned n) {
    if (!active || n>1) return -1;
    side=n;
    tg18_t *t=&sides[n];
    ur_feed(t);
    if (!ur_rx_count(t)) return -1;
    int b=t->ur_rx[t->ur_rx_r++&63];
    ur_feed(t);
    return b;
}
__attribute__((visibility("default"))) int meets_ir_irq(unsigned n) {
    return active && n<2 ? sides[n].irq : -1;
}
