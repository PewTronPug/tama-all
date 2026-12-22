/* Disposable register/cycle harness for the exact original Paramix IrDA
 * section. No upstream code vendored here; see the pinned extraction script.
 * Register access, host queue, clocks, IRQ recorder are generated test glue. */
#include <assert.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>

typedef struct {
    struct { uint64_t cycles; } cpu;
    uint32_t ctrl, divisor, sys_hz, cpu_hz;
    uint64_t ur_next_rx, ur_tx_busy_until, ur_tx_evt, next_event, ir_last_activity;
    unsigned ur_rx_r, ur_rx_w, ir_tx_count;
    uint8_t ur_rx[64];
    int irq;
} tg18_t;

enum { CAP = 32 };
typedef struct { uint8_t bytes[CAP]; unsigned rd, wr; } Pipe;
static Pipe *incoming, *outgoing;
static unsigned reg_access;
static int pipe_write(Pipe *p, uint8_t b) {
    if (!p || p->wr == CAP) return 0;
    p->bytes[p->wr++] = b;
    return 1;
}
static uint32_t get_register(tg18_t *t, uint32_t a) {
    reg_access++;
    if (a == 0xC0060008u) return t->ctrl;
    if (a == 0xC006000Cu) return t->divisor;
    assert(!"unexpected address in UART section");
    return 0;
}
#define R(a) get_register(t, a)
#define T18_LINK 1
static int tg18_link_ir_in(uint8_t *b) {
    if (!incoming || incoming->rd == incoming->wr) return 0;
    *b = incoming->bytes[incoming->rd++];
    return 1;
}
static void tg18_link_ir_out(uint8_t b) {
    assert(pipe_write(outgoing, b));
}
static void set_irq(tg18_t *t, unsigned n, int on) {
    assert(n == 14);
    t->irq = on;
}
#include "meets-toy-ir.inc"

int main(void) {
    const unsigned span = 1000;
    tg18_t a = {.ctrl=0x2000, .divisor=100, .sys_hz=24000000, .cpu_hz=24000000};
    tg18_t b = a;
    a.cpu.cycles = b.cpu.cycles = 100000;
    a.next_event = b.next_event = UINT64_MAX;
    a.ctrl |= 0x4000;
    b.ctrl |= 0x8000;
    Pipe a_to_b = {0}, b_to_a = {0};
    assert(ur_byte_cycles(&a) == span);
    assert((ur_status(&a) & 0xC0) == 0xC0);
    outgoing = &a_to_b;
    for (unsigned i=0; i<16; i++) ur_tx(&a, (uint8_t)(0xA0+i));
    assert(a_to_b.wr == 16 && a.ir_tx_count == 16);
    assert((ur_status(&a) & 0x4020) == 0x20 && a.ur_tx_evt == 101000);
    a.cpu.cycles += span;
    assert((ur_status(&a) & 0x4020) == 0x4000);
    ur_tx(&a, 0xB0);
    a.cpu.cycles = a.ur_tx_busy_until;
    assert((ur_status(&a) & 0xC0) == 0xC0);
    incoming = &a_to_b;
    ur_feed(&b);
    assert(ur_rx_count(&b) == 1 && b.irq);
    b.cpu.cycles += span-1;
    ur_feed(&b);
    assert(ur_rx_count(&b) == 1);
    b.cpu.cycles++;
    for (unsigned i=1; i<=16; i++, b.cpu.cycles+=span) ur_feed(&b);
    assert(ur_rx_count(&b) == 16 && a_to_b.rd == 16);
    for (unsigned i=0; i<16; i++) assert(b.ur_rx[b.ur_rx_r++ & 63] == 0xA0+i);
    ur_feed(&b);
    assert(ur_rx_count(&b) == 1 && b.ur_rx[b.ur_rx_r++ & 63] == 0xB0);
    ur_feed(&b);
    assert(ur_rx_count(&b) == 0 && !b.irq);
    outgoing = &b_to_a;
    ur_tx(&b, 0x44);
    incoming = &b_to_a;
    ur_feed(&a);
    assert(ur_rx_count(&a) == 1 && a.ur_rx[a.ur_rx_r++ & 63]==0x44);
    assert(a.irq && reg_access); /* TX-ready IRQ, not RX-enable. */
    a.ctrl &= ~0x4000u;
    ur_irq(&a);
    assert(!a.irq);
    incoming = outgoing = NULL;
    memset(&a_to_b, 0, sizeof a_to_b); memset(&b_to_a, 0, sizeof b_to_a);
    ur_feed(&a); ur_feed(&b);
    assert(!ur_rx_count(&a) && !ur_rx_count(&b));
    puts("SOFTWARE TESTED: pinned original T18 toy IR functions; byte deadlines, 16-slot backpressure, readiness, RX interrupt, two directions, teardown. Generated registers and host pipe only; no app radio, Station or game test.");
}
