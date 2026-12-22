/* Separate P's only read-only serial media diagnostic. Never force a retail
 * identity/profile or alter protection/usage state. All mutating/unknown
 * commands (including WREN) quarantine this disposable guest. */
#define PS_SLOT_SELECT 0x30038cu
#define PS_SLOT_TX 0x301704u
#define PS_SLOT_SIZE 0x40000u
static uint8_t ps_stock_media[PS_SLOT_SIZE],ps_stock_id[3],ps_stock_status;
static struct {Emu *guest;bool used,selected,fault,pending;uint8_t op,cmd,addr_n,id_n;uint32_t addr,offered,consumed,data_reads;} ps_stock;
static void ps_stock_fault(void){ps_stock.fault=true;ps_stock.pending=false;}
static bool ps_stock_select_high(Emu *e){return (e->ioram[PS_SLOT_SELECT-e->dev.io_base]&0x10u)!=0;}
static bool ps_stock_attach(Emu *e,unsigned model){
 if(!e||model!=13||ps_stock.used||ps_stock.fault||!ps_stock_select_high(e)||(ps_stock_status&3u))return false;
 ps_stock.guest=e;ps_stock.used=true;return true;
}
static void ps_stock_select(Emu *e,uint32_t a,uint8_t v){
 if(e!=ps_stock.guest||!e||a!=PS_SLOT_SELECT||ps_stock.fault)return;
 bool selected=!(v&0x10u);if(selected==ps_stock.selected)return;
 if(ps_stock.pending){ps_stock_fault();return;}
 ps_stock.selected=selected;ps_stock.op=ps_stock.cmd=ps_stock.addr_n=ps_stock.id_n=0;ps_stock.addr=0;
}
static uint8_t ps_stock_shift(uint8_t in,bool *meaningful){
 *meaningful=false;
 switch(ps_stock.op){
 case 0:
  ps_stock.cmd=in;
  if(in==0x03||in==0x0b)ps_stock.op=1;
  else if(in==0x9f)ps_stock.op=4;
  else if(in==0x05)ps_stock.op=5;
  else ps_stock_fault();
  return 0xff;
 case 1:
  ps_stock.addr=(ps_stock.addr<<8)|in;
  if(++ps_stock.addr_n==3){
   if(ps_stock.addr>=PS_SLOT_SIZE)ps_stock_fault();
   else ps_stock.op=ps_stock.cmd==0x0b?2:3;
  }
  return 0xff;
 case 2:ps_stock.op=3;return 0xff;
 case 3:
  if(ps_stock.addr>=PS_SLOT_SIZE){ps_stock_fault();return 0xff;}
  *meaningful=true;ps_stock.data_reads++;return ps_stock_media[ps_stock.addr++];
 case 4:
  if(ps_stock.id_n>=3){ps_stock_fault();return 0xff;}
  *meaningful=true;return ps_stock_id[ps_stock.id_n++];
 case 5:*meaningful=true;return ps_stock_status;
 default:ps_stock_fault();return 0xff;
 }
}
static bool ps_stock_write(Emu *e,uint32_t a,uint32_t v){
 if(!e||e!=ps_stock.guest||a!=PS_SLOT_TX||!ps_stock.selected)return false;
 if(ps_stock.fault)return true;
 if(ps_stock.pending||v>255||ps_stock.offered>=262144){ps_stock_fault();return true;}
 bool meaningful=false;uint8_t result=ps_stock_shift((uint8_t)v,&meaningful);
 if(ps_stock.fault)return true;
 ioram_w32(e,a,v);ioram_w32(e,SIO_RX,result);
 if(meaningful){ps_stock.pending=true;ps_stock.offered++;}
 return true;
}
static void ps_stock_read(Emu *e,uint32_t a){
 if(e&&e==ps_stock.guest&&a==SIO_RX&&ps_stock.selected&&!ps_stock.fault&&ps_stock.pending){ps_stock.pending=false;ps_stock.consumed++;}
}
static bool ps_stock_detach(Emu *e){
 if(!e||e!=ps_stock.guest||ps_stock.selected||ps_stock.pending||ps_stock.fault||!ps_stock_select_high(e)||ps_stock.offered!=ps_stock.consumed){if(e&&e==ps_stock.guest)ps_stock_fault();return false;}
 ps_stock.guest=NULL;memset(ps_stock_media,0,sizeof ps_stock_media);return true;
}
