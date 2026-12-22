/* Dedicated generated UART interaction fixture. Only test code can touch the
   generated mode address and perform guest-equivalent MMIO operations. */
static bool fixture_live(void){
 return opened&&(edition==LAB_IR_PS||edition==LAB_IR_IDL)&&lab_ir.guest==m&&!ir_discard_required;
}
EX int color_ir_fixture_connect(void){
 if(!opened||(edition!=LAB_IR_PS&&edition!=LAB_IR_IDL))return 0;
 const bool ps=edition==LAB_IR_PS;
 const uint32_t base=m->dev.a0ram_base;
 if(!color_ir_attach(ps?base+0x100:0,ps?0:base+0x180))return 0;
 if(ps)m->a0ram[0x100]=1;
 // The generated iD L context deliberately remains empty to emulate bootstrap.
 periph_write8(m,IR_TRIG,1);
 return color_ir_state()==2;
}
EX int color_ir_fixture_advance(uint32_t cycles){
 if(!fixture_live()||lab_ir.fault||!cycles||cycles>4096||m->cycles>10000000u-cycles)return 0;
 m->cycles+=cycles;periph_tick(m,cycles);m->last_tick=m->cycles;
 return !lab_ir.fault;
}
EX int color_ir_fixture_guest_write(uint32_t byte){
 if(!fixture_live()||!lab_ir_ready(m)||byte>255||g_ir.tx_ready_at)return 0;
 periph_write8(m,IR_BASE,(uint8_t)byte);
 return !lab_ir.fault;
}
EX int color_ir_fixture_guest_read(void){
 if(!fixture_live()||!lab_ir_ready(m)||!(periph_read8(m,IR_STAT)&1))return -1;
 return periph_read8(m,IR_RXDATA);
}
EX int color_ir_fixture_disconnect(void){
 if(!fixture_live()||!color_ir_detach())return 0;
 periph_write8(m,IR_TRIG,0);
 if(edition==LAB_IR_PS)m->a0ram[0x100]=0;
 return color_ir_state()==0?1:2; // 2 means abort/discard, not a clean detach.
}
