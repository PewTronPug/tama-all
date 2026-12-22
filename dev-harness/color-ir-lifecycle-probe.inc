/* Developer-generated probe only. Never part of the pinned Player or pane. */
#ifdef NDEBUG
#error "Generated diagnostic requires active C assertions; compile with -UNDEBUG"
#endif
#include <assert.h>
static void ir_fixture_tick_at(uint64_t target){
 assert(target>=m->cycles);
 const uint32_t n=(uint32_t)(target-m->cycles);
 m->cycles=target;periph_tick(m,n);m->last_tick=target;
}
EX void color_ir_fixture_rtc(void){periph_rtc_set(m,1700000000u);}
EX int color_ir_fixture_lifecycle(unsigned model){
 assert(opened&&edition==model&&(model==LAB_IR_PS||model==LAB_IR_IDL));
 const bool ps=model==LAB_IR_PS;
 const uint32_t ram=m->dev.a0ram_base,mode=ram+0x100,ctx=ram+0x180;
 const uint8_t first=ps?0x71:0x72,second=ps?0x81:0x82;
 const uint64_t start=m->cycles;
 assert(!color_ir_attach(ps?0:mode,ps?ctx:0));
 assert(color_ir_attach(ps?mode:0,ps?0:ctx));
 assert(!color_ir_quiet_save()&&!color_ir_quiet_restore(4));
 ir_io[0]=first;assert(!color_ir_offer(1));
 periph_write8(m,IR_TRIG,1);
 if(ps){assert(!color_ir_offer(1));m->a0ram[mode-ram]=1;}
 else assert(!ir_session(m));
 ir_io[0]=first;assert(color_ir_offer(1));
 ir_fixture_tick_at(start+319);assert(!(periph_read8(m,IR_STAT)&1));
 ir_fixture_tick_at(start+320);assert((periph_read8(m,IR_STAT)&1)&&periph_read8(m,IR_RXDATA)==first);
 periph_write8(m,IR_BASE,first);
 ir_fixture_tick_at(start+639);assert(!color_ir_take());
 ir_fixture_tick_at(start+640);assert(color_ir_take()==1&&ir_io[0]==first);
 assert(color_ir_detach()&&color_ir_state()==0);
 assert(!color_ir_take()&&!color_ir_offer(1));
 assert(color_ir_attach(ps?mode:0,ps?0:ctx)&&!color_ir_take());
 ir_io[0]=second;assert(color_ir_offer(1));
 // Detach/reattach does not reset the original native receive cadence.
 // At start+640 the next receive deadline is already due, so the next
 // positive native peripheral step delivers the queued byte.
 assert(!(periph_read8(m,IR_STAT)&1));
 ir_fixture_tick_at(start+641);assert(periph_read8(m,IR_STAT)&1);
 // Deliberately do not acknowledge the guest RX register. Teardown must
 // quarantine; it is not an ordinary clean detach and cannot be saved.
 assert(color_ir_detach()&&color_ir_state()==3);
 assert(!color_ir_attach(ps?mode:0,ps?0:ctx)&&!color_ir_offer(1)&&!color_ir_take());
 assert(!color_ir_quiet_save()&&!color_ir_quiet_restore(4));
 return 0;
}

EX int color_ir_fixture_overrun(unsigned model){
 const bool ps=model==LAB_IR_PS;assert(opened&&edition==model&&(ps||model==LAB_IR_IDL));
 const uint32_t ram=m->dev.a0ram_base,mode=ram+0x100,ctx=ram+0x180;
 assert(color_ir_attach(ps?mode:0,ps?0:ctx));if(ps)m->a0ram[mode-ram]=1;
 const uint64_t start=m->cycles;periph_write8(m,IR_TRIG,1);
 ir_io[0]=0x31;ir_io[1]=0x32;assert(color_ir_offer(2));
 ir_fixture_tick_at(start+320);assert((periph_read8(m,IR_STAT)&1)&&color_ir_state()==2);
 ir_fixture_tick_at(start+21119);assert(color_ir_state()==2&&tc_ir_avail());
 ir_fixture_tick_at(start+21120);assert(color_ir_state()==3&&lab_ir.count==1&&!tc_ir_avail());
 assert(periph_read8(m,IR_RXDATA)==0x31);
 assert(color_ir_detach()&&color_ir_state()==3&&!color_ir_quiet_save()&&!color_ir_quiet_restore(4));
 return 0;
}
