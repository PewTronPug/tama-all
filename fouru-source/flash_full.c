/* Same-build 4U flash section: committed backing and exact native slot layout. */
#include <stddef.h>
extern unsigned char *SHA256(const unsigned char *,size_t,unsigned char *);
enum { F_IMAGE=0x800000, F_HEADER=48+4*OVL_SLOTS, F_ENTRY=OVL_SIZE+4,
       F_MAX=F_HEADER+F_IMAGE/OVL_SIZE*F_ENTRY+OVL_SLOTS*OVL_SIZE+4 };
static uint32_t fget(const uint8_t *p) {
 return (uint32_t)p[0]|(uint32_t)p[1]<<8|(uint32_t)p[2]<<16|(uint32_t)p[3]<<24;
}
static void fput(uint8_t *p,uint32_t v) { for(unsigned i=0;i<4;i++)p[i]=(uint8_t)(v>>(8*i)); }
static uint32_t fcrc(const uint8_t *p,size_t n) {
 uint32_t c=UINT32_MAX;while(n--){c^=*p++;for(unsigned i=0;i<8;i++)c=(c>>1)^((0u-(c&1u))&UINT32_C(0xedb88320));}return ~c;
}
static bool aligned_flash(uint32_t b){return b<=F_IMAGE-OVL_SIZE && !(b&(OVL_SIZE-1));}
static bool flash_native_valid(const Emu *e) {
 if(!e||!e->rom||e->dev.rom_size!=F_IMAGE||e->dev.osc3_hz!=30000000||!e->dev.nfc_pn512||
    e->par_base||e->pg_base||e->flash_state||e->flash_busy||e->flash_lost_writes||e->flash_autoselect||
    e->ovl.n<0||e->ovl.n>OVL_SLOTS) return false;
 uint32_t blocks[4]={0};
 for(unsigned i=0;i<OVL_SLOTS;i++){
  const uint32_t at=e->ovl.base[i]; if(!e->ovl.mem[i])return false;
  if(at==UINT32_MAX)continue;
  if(i>=(unsigned)e->ovl.n||!aligned_flash(at))return false;
  for(unsigned j=0;j<i;j++)if(e->ovl.base[j]==at)return false;
  unsigned b=at>>16;if(b)blocks[b>>5]|=1u<<(b&31);
 }
 if(memcmp(e->ovl_blk,blocks,sizeof blocks)||e->rom_blk[0])return false;
 for(unsigned i=0;i<128;i++){
  const uint8_t *p=e->rom+i*65536u;
  if(e->rom_src[i]!=p||(i&&e->rom_blk[i]!=((blocks[i>>5]>>(i&31))&1?NULL:p)))return false;
 }
 for(unsigned i=0;i<4;i++)if(e->pg_blk[i])return false;
 return true;
}
static size_t flash_capture_full(const Emu *e,const uint8_t *base,uint8_t *out,size_t capacity) {
 if(capacity<F_MAX||!flash_native_valid(e))return 0;
 memcpy(out,"4UF4",4);fput(out+8,(unsigned)e->ovl.n);fput(out+12,(unsigned)e->flash_dirty);
 if(!SHA256(base,F_IMAGE,out+16))return 0;
 uint8_t *dst=out+F_HEADER;unsigned count=0;
 for(uint32_t at=0;at<F_IMAGE;at+=OVL_SIZE)if(memcmp(base+at,e->rom+at,OVL_SIZE)){
  fput(dst,at);memcpy(dst+4,e->rom+at,OVL_SIZE);dst+=F_ENTRY;count++;
 }
 fput(out+4,count);
 for(unsigned i=0;i<OVL_SLOTS;i++){
  const uint32_t at=e->ovl.base[i]; fput(out+48+4*i,at);
  if(at!=UINT32_MAX){memcpy(dst,e->ovl.mem[i],OVL_SIZE);dst+=OVL_SIZE;}
 }
 const size_t bytes=(size_t)(dst-out);fput(dst,fcrc(out,bytes));return bytes+4;
}
static bool flash_preflight_full(const Emu *e,const uint8_t *base,const uint8_t *in,size_t n) {
 if(n<F_HEADER+4||n>F_MAX||memcmp(in,"4UF4",4)||!flash_native_valid(e)||e->ovl.n||e->flash_dirty)return false;
 const unsigned count=fget(in+4),span=fget(in+8),dirty=fget(in+12);unsigned live=0;
 if(count>F_IMAGE/OVL_SIZE||span>OVL_SLOTS||dirty>1)return false;
 for(unsigned i=0;i<OVL_SLOTS;i++){
  if(e->ovl.base[i]!=UINT32_MAX)return false;
  const uint32_t at=fget(in+48+4*i);if(at==UINT32_MAX)continue;
  if(i>=span||!aligned_flash(at))return false;
  for(unsigned j=0;j<i;j++)if(fget(in+48+4*j)==at)return false;
  live++;
 }
 if(n!=F_HEADER+(size_t)count*F_ENTRY+(size_t)live*OVL_SIZE+4||fcrc(in,n-4)!=fget(in+n-4))return false;
 uint8_t digest[32];if(memcmp(e->rom,base,F_IMAGE)||!SHA256(base,F_IMAGE,digest)||memcmp(in+16,digest,32))return false;
 uint32_t prev=0;
 for(unsigned i=0;i<count;i++){
  const uint8_t *p=in+F_HEADER+(size_t)i*F_ENTRY;const uint32_t at=fget(p);
  if(!aligned_flash(at)||(i&&at<=prev)||!memcmp(p+4,base+at,OVL_SIZE))return false;
  prev=at;
 }
 return true;
}
static void flash_apply_full(Emu *e,uint8_t *backing,const uint8_t *in) {
 unsigned count=fget(in+4);e->ovl.n=(int)fget(in+8);e->flash_dirty=fget(in+12)!=0;
 const uint8_t *p=in+F_HEADER;
 for(unsigned i=0;i<count;i++,p+=F_ENTRY)memcpy(backing+fget(p),p+4,OVL_SIZE);
 for(unsigned i=0;i<OVL_SLOTS;i++){
  const uint32_t at=fget(in+48+4*i);e->ovl.base[i]=at;
  if(at==UINT32_MAX)continue;
  memcpy(e->ovl.mem[i],p,OVL_SIZE);p+=OVL_SIZE;
  unsigned b=at>>16;
  if(b){e->ovl_blk[b>>5]|=1u<<(b&31);tc_blk_update(e,b);}
 }
 e->fw_ptr=NULL;e->fw_len=0;e->fw_lo=UINT32_MAX;
}
