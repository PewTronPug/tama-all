/* Test-only native probe against separately checked-out GPL-3.0 Tamacube
   source. No guest CPU, firmware, media, QR decoding or protected formats.
   Link the original camera peripheral with a generated DMA sink and IRQ spy.
   Do not package this linked binary into Tama All. */
#include <assert.h>
#include <stdio.h>
#include <string.h>
#include "pix_hw.c"
PixState M;
PixHost H;
static uint8_t sink[2048],frame[CAM_BYTES];
static unsigned irq10,irq11,writes;
static const uint32_t base=0x30000000u;
int arm_write(uint32_t addr,const uint8_t *in,uint32_t n){assert(addr>=base&&addr-base<=sizeof sink&&n<=sizeof sink-(addr-base));memcpy(sink+addr-base,in,n);writes++;return 0;}
void arm_irq(int n,int level){assert(level==1);if(n==10)irq10++;else if(n==11)irq11++;else assert(0);}
uint32_t arm_systick_rvr(void){return 0;}
static void clear(void){memset(&M,0,sizeof M);memset(sink,0xa5,sizeof sink);irq10=irq11=writes=0;}
static void arm_camera(uint32_t mode,unsigned n){cap_wr(CAP,mode);cap_wr(CAP+4,base);cap_wr(CAP+0x10,16);cap_wr(CAP+0x114,n);cap_wr(CAP+0x118,1);}
int main(void){
 for(unsigned i=0;i<sizeof frame;i++)frame[i]=(uint8_t)(i*13u+7u);
 clear();assert(PIX_CAM_W==320&&PIX_CAM_H==240&&CAM_BYTES==153600);
 cap_wr(CAP+0x118,1);assert(!cap_on());cap_wr(CAP,0x8000);assert(cap_on());
 cap_wr(CAP+0x118,0);assert(!cap_on());clear();M.camera=frame;
 arm_camera(0x8000,64);assert(cap_on());assert(cap_due(100)==100);cap_line();assert(M.cap.line==1&&irq11==1&&irq10==0&&cap_on());
 const uint64_t due=cap_due(100);assert(due>100);cap_line();assert(!cap_on()&&irq11==2&&irq10==1&&M.cap.frames==1&&writes==2&&!memcmp(sink,frame,64));
 for(unsigned i=64;i<sizeof sink;i++)assert(sink[i]==0xa5);
 clear();M.camera=frame;arm_camera(0x8200,256);
 for(unsigned i=0;i<8;i++)cap_line();assert(!cap_on()&&irq11==8&&irq10==1&&M.cap.frames==1&&writes==32);
 for(unsigned row=0;row<8;row++)for(unsigned col=0;col<8;col++){
  assert(sink[row*8+col]==frame[row*32+2*col]);
  assert(sink[64+row*8+col]==frame[row*32+16+2*col]);
  assert(sink[128+row*8+col]==frame[row*32+4*col+1]);
  assert(sink[192+row*8+col]==frame[row*32+4*col+3]);
 }
 for(unsigned i=256;i<sizeof sink;i++)assert(sink[i]==0xa5);
 clear();arm_camera(0x8000,32);assert(cap_on());cap_line();assert(writes==0&&irq11==1&&irq10==1&&M.cap.frames==1&&!cap_on());
 puts("UPSTREAM SYNTHETIC CAMERA COMPONENT ONLY: actual Tamacube 320x240 YUYV linear/strip DMA, separate power/trigger, exact generated 2-line/8-line data, IRQ completion and null picture no writes. No current shelf Pix Party camera hook, native scan or stock acceptance.");return 0;
}
