/* Separate generated PROBE BUILD ONLY, never exported by pinned candidates. */
#ifdef NDEBUG
#error "Generated diagnostic requires active C assertions; compile with -UNDEBUG"
#endif
#include <assert.h>
static void fixture_tick(uint32_t delta){m->cycles+=delta;periph_tick(m,delta);m->last_tick=m->cycles;}
static uint8_t fixture_reply(void){
 fixture_tick(0);assert(periph_read8(m,IR_STAT)&1);return periph_read8(m,IR_RXDATA);
}
static void fixture_write(uint8_t addr,uint8_t val){
 periph_write8(m,IR_BASE,addr);periph_write8(m,IR_BASE,val);assert(fixture_reply()==addr);
}
static uint8_t fixture_read(uint8_t addr){periph_write8(m,IR_BASE,addr|128);return fixture_reply();}
EX void nfc_fixture_prepare(void){
#ifdef PANE_4U
 m->sp=m->dev.a0ram_base+0x100;itc_scan(m);
#endif
 periph_rtc_set(m,1700000000u);
}
EX int nfc_fixture_run(void){
 _Static_assert(sizeof g_pn==84,"preserve original checkpoint ABI's PN512 field");
 assert(nfc_pane_begin());
 periph_write8(m,IR_TRIG,1);fixture_write(4,0x7f);
#ifdef PANE_4U
 const uint8_t generated[3]={0x63,0x41,0xab};
#else
 const uint8_t generated[3]={0xc8,0x58,0x75};
#endif
 for(unsigned i=0;i<3;i++)fixture_write(9,generated[i]);
 fixture_write(1,12);assert(!nfc_pane_take()&&!nfc_pane_offer(1,1));
 fixture_write(13,128);fixture_tick(2);assert(!nfc_pane_take());
 fixture_tick(1);assert(nfc_pane_take()==3);
 for(unsigned i=0;i<3;i++)assert(nfc_pane_io()[i]==generated[i]);
 const uint32_t turn=nfc_pane_turn();
 assert(!nfc_pane_offer(turn+1,2)&&!nfc_pane_offer(turn,65)&&!nfc_pane_finish());
 nfc_pane_io()[0]=generated[1];nfc_pane_io()[1]=generated[0];
 assert(nfc_pane_offer(turn,2)&&!nfc_pane_offer(turn,1));
 assert(fixture_read(9)==generated[1]&&fixture_read(9)==generated[0]);
 fixture_write(1,0);
 assert(nfc_pane_finish()&&!nfc_pane_state());
 /* A reattached pane can never recycle a completed turn. A host reply
    from the prior attachment is stale even after a new TX is taken. */
 assert(nfc_pane_begin()&&!nfc_pane_take()&&!nfc_pane_offer(turn,1));
 fixture_write(4,0x7f);
 fixture_write(9,generated[2]);fixture_write(1,12);fixture_write(13,128);
 fixture_tick(3);
 assert(nfc_pane_take()==1&&nfc_pane_io()[0]==generated[2]);
 const uint32_t second=nfc_pane_turn();
 assert(second==turn+1);
 nfc_pane_io()[0]=generated[0];
 assert(!nfc_pane_offer(turn,1));
 assert(nfc_pane_offer(second,1));
 /* RX deliberately stays unread. A graceful finish must refuse it,
    then abort must clear the pending FIFO and prevent checkpointing. */
 assert(!nfc_pane_finish()&&nfc_pane_abort()&&nfc_pane_state()==2);
 assert(!nfc_pane_begin()&&!nfc_pane_take()&&!nfc_pane_offer(second,1)&&!nfc_pane_save()&&!nfc_pane_restore(4));
 return 0;
}
/* Actual archived UART latch and IRQ with generated modeled-register replies. */
EX int nfc_fixture_uart_reply_queue(void){
 const uint32_t irq=0x300286u;
#ifdef PANE_4U
 const uint8_t one=0x31,two=0x73;
#else
 const uint8_t one=0x52,two=0xc9;
#endif
 assert(nfc_pane_begin());
 periph_write8(m,IR_TRIG,0);periph_write8(m,irq,0x30);
 periph_write8(m,IR_BASE,9);periph_write8(m,IR_BASE,one);
 periph_write8(m,IR_BASE,0x80|10);
 periph_write8(m,IR_BASE,9);periph_write8(m,IR_BASE,two);
 periph_write8(m,IR_BASE,0x80|10);
 periph_write8(m,IR_BASE,0x80|9);periph_write8(m,IR_BASE,0x80|9);
 fixture_tick(0);
 assert((periph_read8(m,irq)&0x30)==0x20&&!(periph_read8(m,IR_STAT)&1));
 assert(!nfc_pane_finish()&&!nfc_pane_save());
 periph_write8(m,irq,0x30);periph_write8(m,IR_TRIG,1);fixture_tick(0);
 assert((periph_read8(m,irq)&0x30)==0x10&&(periph_read8(m,IR_STAT)&1));
 const uint8_t expected[]={9,1,9,2,one,two};
 for(unsigned i=0;i<sizeof expected;i++){
  assert((periph_read8(m,irq)&0x10)&&(periph_read8(m,IR_STAT)&1));
  periph_write8(m,irq,0x10);fixture_tick(4096);
  assert(!(periph_read8(m,irq)&0x10)&&(periph_read8(m,IR_STAT)&1));
  assert(!nfc_pane_finish());assert(periph_read8(m,IR_RXDATA)==expected[i]);
  assert(!(periph_read8(m,IR_STAT)&1));fixture_tick(0);
 }
 assert(!(periph_read8(m,irq)&0x30)&&!(periph_read8(m,IR_STAT)&1));
 assert(nfc_pane_finish()&&nfc_pane_begin());
 periph_write8(m,IR_BASE,0x80|10);fixture_tick(0);
 assert(periph_read8(m,IR_STAT)&1);
 assert(!nfc_pane_finish()&&nfc_pane_abort()&&nfc_pane_state()==2);
 assert(!nfc_pane_begin()&&!nfc_pane_save()&&!nfc_pane_restore(4));return 0;
}
