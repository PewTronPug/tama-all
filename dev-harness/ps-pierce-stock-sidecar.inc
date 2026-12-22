EX int ps_stock_open(void){return !opened&&color_open(13,ROM_MAX);}
EX uint8_t *ps_stock_media_input(void){return opened&&!ps_stock.used&&!ps_stock.fault?ps_stock_media:NULL;}
EX uint32_t ps_stock_flags(void){return !opened?0:(ps_stock.guest?1u:0)|(ps_stock.selected?2u:0)|(ps_stock.pending?4u:0)|(ps_stock.fault?8u:0)|(ps_stock.used?16u:0)|(ps_stock_select_high(m)?32u:0);}
EX int ps_stock_mount(uint32_t id,uint32_t status){if(!opened||edition!=13||ps_stock.used||ps_stock.fault||!id||id>0xffffff||status>255||(status&3))return 0;
 ps_stock_id[0]=(uint8_t)(id>>16);ps_stock_id[1]=(uint8_t)(id>>8);ps_stock_id[2]=(uint8_t)id;ps_stock_status=(uint8_t)status;
 return ps_stock_attach(m,edition);}
EX int ps_stock_eject(void){return opened&&ps_stock_detach(m);}
EX uint32_t ps_stock_received(void){return ps_stock.consumed;}
EX uint32_t ps_stock_offered(void){return ps_stock.offered;}
EX uint32_t ps_stock_data_reads(void){return ps_stock.data_reads;}
EX uint32_t ps_stock_save(void){return opened&&!ps_stock.guest&&!ps_stock.fault&&ps_stock_select_high(m)?lab_saved():0;}
EX int ps_stock_restore(uint32_t n){return opened&&!ps_stock.used&&!ps_stock.guest&&!ps_stock.fault&&m->cycles==0&&lab_restore(n);}
EX int ps_stock_tick(uint32_t us){return opened&&!ps_stock.fault&&color_tick(us)&&!ps_stock.fault;}
#ifdef PS_STOCK_GENERATED
#ifdef NDEBUG
#error "Native generated assertions required"
#endif
#include <assert.h>
EX int ps_stock_probe_prepare(void){if(!opened||ps_stock.used)return 0;periph_rtc_set(m,1700000000u);periph_write8(m,PS_SLOT_SELECT,(uint8_t)(m->ioram[PS_SLOT_SELECT-m->dev.io_base]|0x10u));return 1;}
EX int ps_stock_probe(unsigned mode){
 assert(opened&&!ps_stock.used);
 periph_rtc_set(m,1700000000u);
 periph_write8(m,PS_SLOT_SELECT,(uint8_t)(m->ioram[PS_SLOT_SELECT-m->dev.io_base]|0x10u));
 assert(ps_stock_save());ps_stock_media[7]=0x39;
 assert(ps_stock_mount(0x123412,0x1c));
 const uint8_t prior=m->ioram[PS_SLOT_SELECT-m->dev.io_base];periph_write8(m,PS_SLOT_SELECT,prior&~0x10u);
 if(mode==1){periph_write32(m,PS_SLOT_TX,6);assert(ps_stock.fault&&!ps_stock_save());return 1;}
 periph_write32(m,PS_SLOT_TX,0x03);periph_write32(m,PS_SLOT_TX,0);periph_write32(m,PS_SLOT_TX,0);periph_write32(m,PS_SLOT_TX,7);periph_write32(m,PS_SLOT_TX,0);
 assert(ps_stock.pending&&ps_stock_offered()==1&&ps_stock_received()==0);
 if(mode==2){periph_write32(m,PS_SLOT_TX,0);assert(ps_stock.fault&&!ps_stock_save());return 1;}
 assert(periph_read32(m,SIO_RX)==0x39&&ps_stock_received()==1);
 periph_write8(m,PS_SLOT_SELECT,prior|0x10u);
 assert(ps_stock_eject()&&ps_stock_save()&&!ps_stock_mount(0x123412,0x1c));return 1;
}
#endif
