/* SYNTHETIC TEST ONLY: Plus Color bit 5 input level, no IR frame or RF model.
   A bounded, explicitly supplied schedule in the selected disposable Emu's
   absolute cycle domain replaces only its idle-high GPIO sample. */
typedef struct { uint64_t at; bool high; } PlusGpioEdge;
enum { PLUS_IR_GPIO_BIT=5, PLUS_GPIO_MAX_EDGES=32, PLUS_GPIO_MAX_CYCLES=1000000 };
static struct {
 const Emu *owner;
 size_t count,next;
 uint64_t seen;
 bool high;
 PlusGpioEdge edges[PLUS_GPIO_MAX_EDGES];
} plus_gpio_lab;

static bool plus_gpio_lab_profile(const Emu *e){
 return e&&e->dev.ir_gpio&&e->dev.ir_gpio_rx_bit==PLUS_IR_GPIO_BIT&&
  !e->dev.nfc_pn512&&e->dev.rom_base==0x00c00000&&e->dev.rom_size==0x00400000&&
  e->dev.ttbr_reset==0x00c00000&&e->dev.osc3_hz==20000000;
}
static void plus_gpio_lab_clear(void){memset(&plus_gpio_lab,0,sizeof plus_gpio_lab);}
static bool plus_gpio_lab_schedule(const Emu *e,unsigned bit,const PlusGpioEdge *edges,size_t count){
 if(plus_gpio_lab.owner||!plus_gpio_lab_profile(e)||bit!=PLUS_IR_GPIO_BIT||
    !edges||!count||count>PLUS_GPIO_MAX_EDGES||(count&1))return false;
 uint64_t prev=e->cycles;
 for(size_t i=0;i<count;i++){
  if(edges[i].at<=prev||edges[i].at-e->cycles>PLUS_GPIO_MAX_CYCLES||
     edges[i].high!=(bool)(i&1))return false;
  prev=edges[i].at;
 }
 plus_gpio_lab.owner=e;plus_gpio_lab.seen=e->cycles;plus_gpio_lab.high=true;
 memcpy(plus_gpio_lab.edges,edges,count*sizeof *edges);plus_gpio_lab.count=count;
 return true;
}
static bool plus_gpio_lab_sample_high(const Emu *e){
 if(e!=plus_gpio_lab.owner)return true;
 if(!plus_gpio_lab_profile(e)||e->cycles<plus_gpio_lab.seen){
  plus_gpio_lab_clear();return true;
 }
 plus_gpio_lab.seen=e->cycles;
 while(plus_gpio_lab.next<plus_gpio_lab.count&&
       plus_gpio_lab.edges[plus_gpio_lab.next].at<=e->cycles){
  plus_gpio_lab.high=plus_gpio_lab.edges[plus_gpio_lab.next++].high;
 }
 if(plus_gpio_lab.next==plus_gpio_lab.count){plus_gpio_lab_clear();return true;}
 return plus_gpio_lab.high;
}
