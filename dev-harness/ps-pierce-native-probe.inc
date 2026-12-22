/* No user input or real firmware: exact generated Color firmware layout. */
EX int color_pierce_fixture_open(unsigned model){
 if(opened||(model!=13&&model!=12))return 0;
 memset(rom,0,sizeof rom);put(rom+0x400000,0x02000400);
 static const uint8_t generated_digest[32]={0xbc,0x00,0xd1,0x54,0xba,0xd7,0x14,0xe6,0x4d,0x73,0x23,0x9e,0x86,0x14,0x15,0xa0,0x68,0xa5,0xec,0x4b,0x99,0x0c,0x58,0xfe,0x12,0x87,0x4f,0x77,0xc1,0xc3,0xc7,0x77};memcpy(digest,generated_digest,32);
 if(!color_open(model,ROM_MAX))return 0;
 periph_rtc_set(m,1700000000u);
 periph_write8(m,LAB_PIERCE_SELECT,(uint8_t)(m->ioram[LAB_PIERCE_SELECT-m->dev.io_base]|0x10u));return 1;
}
EX int color_pierce_fixture_attach(void){return opened&&m&&lab_pierce_attach(m,edition);}
EX int color_pierce_fixture_select(unsigned selected){
 if(!opened||!m||selected>1||lab_pierce.guest!=m||lab_pierce.discard)return 0;
 uint8_t prior=m->ioram[LAB_PIERCE_SELECT-m->dev.io_base];
 periph_write8(m,LAB_PIERCE_SELECT,selected?(prior&~0x10u):(prior|0x10u));return !lab_pierce.discard;
}
EX int color_pierce_fixture_byte(unsigned value){
 if(!opened||!m||value>255||lab_pierce.guest!=m||!lab_pierce.selected||lab_pierce.discard)return -1;
 periph_write32(m,LAB_PIERCE_TX,value);
 return lab_pierce.discard?-1:(int)(periph_read32(m,SIO_RX)&255);
}
EX int color_pierce_fixture_detach(void){return opened&&m&&lab_pierce_detach(m);}
EX int color_pierce_fixture_state(void){return !opened||!m?0:lab_pierce.discard?3:lab_pierce.guest!=m?0:lab_pierce.selected?2:1;}
EX uint32_t color_pierce_fixture_save(void){return opened&&!lab_pierce.guest&&!lab_pierce.discard?lab_unchecked_save():0;}

#ifdef PIERCE_GENERATED_MUTABLE
EX int color_pierce_fixture_advance(unsigned ticks){return opened&&m&&lab_pierce.guest==m&&!lab_pierce.discard&&pierce_advance(ticks);}
EX uint32_t color_pierce_fixture_checkpoint_ptr(void){return opened&&m&&!lab_pierce.guest&&!lab_pierce.discard?(uint32_t)(uintptr_t)blob:0;}
#endif
