// Fixed generated Cortex-M diagnostic. Protocol facts from GMMan
// tama-para-research protocols/tcp.md, commit 3fe2cc57835895c5797ae01db347ce7202287e7b.
// No retail firmware, encryption secret, stock session, native menu or assets.
#include <stdint.h>
#define MMIO(a) (*(volatile uint32_t*)(uintptr_t)(a))
#define UART 0x4000b000u
#define GPIO 0x40018000u
#define FLASH 0x40022100u
#define RADDR 0x18004000u
#define R ((volatile uint8_t*)(uintptr_t)RADDR)
#ifdef GENERATED_PLAYDATE
#define RAW (R+0x1000)
#define PLAIN (R+0x3000)
#else
#define RAW (R+0x100)
#define PLAIN (R+0x180)
#endif
#define DATA (R+0x220)
#define READBACK (R+0x280)
#define SCRATCH 0x100ff0u
static uint8_t get(void){while(!(MMIO(UART+0x14)&1u)){}return (uint8_t)MMIO(UART);}
static void put(uint8_t b){
 #if defined(GENERATED_GIFT) || defined(GENERATED_PLAYDATE)
 while(!(MMIO(UART+0x14)&(1u<<5))){}
#endif
 MMIO(UART)=b;
}
static void ack(void){put('A');put('C');put('K');put(13);put(10);}
static void nak(void){put('N');put('A');put('K');put(13);put(10);}
static void enq(void){put('E');put('N');put('Q');put(' ');put('0');put(13);put(10);}
static void echo(void){put('E');put('C');put('H');put('O');put(' ');put('R');put('E');put('P');put(13);put(10);}
static uint32_t rotr(uint32_t x,unsigned n){return (x>>n)|(x<<(32-n));}
static const uint32_t K[64]={
0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2};
static const uint8_t secret[]="TAMAALL-GENERATED-DIAGNOSTIC-ONLY";
static void key_for_nonce(uint8_t *key){
 uint32_t w[64];uint8_t block[64];
 for(unsigned i=0;i<64;i++)block[i]=0;
 for(unsigned i=0;i<4;i++)block[i]=RAW[i];
 for(unsigned i=0;i<sizeof(secret)-1;i++)block[4+i]=secret[i];
 unsigned length=4+sizeof(secret)-1;block[length]=0x80;block[62]=(uint8_t)((length*8)>>8);block[63]=(uint8_t)(length*8);
 for(unsigned i=0;i<16;i++)w[i]=(uint32_t)block[4*i]<<24|(uint32_t)block[4*i+1]<<16|(uint32_t)block[4*i+2]<<8|block[4*i+3];
 for(unsigned i=16;i<64;i++){uint32_t u=w[i-15],v=w[i-2];w[i]=w[i-16]+(rotr(u,7)^rotr(u,18)^(u>>3))+w[i-7]+(rotr(v,17)^rotr(v,19)^(v>>10));}
 const uint32_t start[8]={0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19};
 uint32_t a=start[0],b=start[1],c=start[2],d=start[3],e=start[4],f=start[5],g=start[6],h=start[7];
 for(unsigned i=0;i<64;i++){uint32_t t=h+(rotr(e,6)^rotr(e,11)^rotr(e,25))+((e&f)^(~e&g))+K[i]+w[i],u=(rotr(a,2)^rotr(a,13)^rotr(a,22))+((a&b)^(a&c)^(b&c));h=g;g=f;f=e;e=d+t;d=c;c=b;b=a;a=t+u;}
 uint32_t state[8]={a,b,c,d,e,f,g,h};
 for(unsigned i=0;i<8;i++){uint32_t x=state[i]+start[i];for(unsigned j=0;j<4;j++)key[4*i+j]=(uint8_t)(x>>(24-8*j));}
}
static uint16_t crc(const volatile uint8_t *data,unsigned n){uint16_t v=0;for(unsigned i=0;i<n;i++){v^=data[i];for(unsigned j=0;j<8;j++)v=(uint16_t)((v>>1)^((v&1)?0xa001u:0));}return v;}
static uint32_t le32(const volatile uint8_t*p){return (uint32_t)p[0]|(uint32_t)p[1]<<8|(uint32_t)p[2]<<16|(uint32_t)p[3]<<24;}
static unsigned line(void){unsigned count=0;for(;;){uint8_t x=get();if(count>=16)return 0;R[0x40+count++]=x;if(x==10)return count;}}
static int command(unsigned len){
 unsigned n=line();if(n<7||R[0x40]!='P'||R[0x41]!='K'||R[0x42]!='T'||R[0x43]!=' '||R[0x40+n-2]!=13)return 0;
 unsigned x=0;for(unsigned i=4;i<n-2;i++){uint8_t d=R[0x40+i];if(d<'0'||d>'9')return 0;x=x*10+(d-'0');}return x==len;
}
static uint32_t packet(unsigned len,uint8_t expectedType,uint32_t session,int establish){
 if(!command(len)){R[0]=0xf0;for(;;){}}ack();
 for(unsigned attempt=0;attempt<3;attempt++){
  uint8_t key[32];for(unsigned i=0;i<len+16;i++)RAW[i]=get();key_for_nonce(key);
  for(unsigned i=0;i<len+12;i++){unsigned k=i&31;PLAIN[i]=RAW[4+i]^key[k];key[k]=(uint8_t)(key[k]*2+1);}
  if(PLAIN[8]!=0){R[1]++;enq();continue;}
  uint32_t sid=le32(PLAIN);uint16_t expected=(uint16_t)(PLAIN[10]|(uint16_t)PLAIN[11]<<8);
  uint16_t got=crc(PLAIN+12,len);R[8]=(uint8_t)got;R[9]=(uint8_t)(got>>8);
  if((establish?sid==0:sid!=session)||PLAIN[4]!='T'||PLAIN[5]!='C'||PLAIN[6]!='P'||(PLAIN[7]&0x3f)!=expectedType||PLAIN[9]!=255||got!=expected){R[2]++;nak();continue;}
  for(unsigned i=0;i<len;i++)DATA[i]=PLAIN[12+i];R[3]++;R[0]=establish?0x51:0xa1;ack();return sid;
 }
 R[0]=0xef;for(;;){}
}

#ifdef GENERATED_PLAYDATE
#ifdef GENERATED_PLAYDATE_RECIPROCAL
static void playdate_transmit(uint32_t session);
#ifdef GENERATED_PLAYDATE_PHASES
static void playdate_later(uint32_t session);
#endif
#endif
static void enq_at(unsigned i){put('E');put('N');put('Q');put(' ');if(i>=10)put((uint8_t)('0'+i/10));put((uint8_t)('0'+i%10));put(13);put(10);}
static const uint8_t tail[20]={0,0,1,0,0x44,0x33,0x22,0x11,0x88,0x77,0x66,0x55,3,0,0,0,4,12,0,0};
static uint8_t expected_byte(unsigned off){return off<0x20000?(uint8_t)(off*37u+(off>>8)+23u):tail[off-0x20000];}
static void playdate_receive(uint32_t session){
 if(!command(0x20014)){R[0]=0xf0;for(;;){}}ack();
 uint32_t fold=2166136261u;
 for(unsigned idx=0;idx<33;idx++){
  unsigned len=idx<32?4096:20;int good=0;
  for(unsigned attempt=0;attempt<3;attempt++){
   uint8_t key[32];for(unsigned i=0;i<len+16;i++)RAW[i]=get();key_for_nonce(key);
   for(unsigned i=0;i<len+12;i++){unsigned k=i&31;PLAIN[i]=RAW[4+i]^key[k];key[k]=(uint8_t)(key[k]*2+1);}
   if(PLAIN[8]!=idx){R[1]++;enq_at(idx);continue;}
   uint16_t want=(uint16_t)(PLAIN[10]|(uint16_t)PLAIN[11]<<8),got=crc(PLAIN+12,len);
   if(le32(PLAIN)!=session||PLAIN[4]!='T'||PLAIN[5]!='C'||PLAIN[6]!='P'||(PLAIN[7]&0x3f)!=1||PLAIN[9]!=255-idx||got!=want){R[2]++;nak();continue;}
   // Generated fixture validates every decoded native byte; no ghost asset is used.
   for(unsigned i=0;i<len;i++)if(PLAIN[12+i]!=expected_byte(idx*4096u+i)){R[0]=0xe1;put('C');put('A');put('N');put(13);put(10);for(;;){}}
   for(unsigned i=0;i<len;i++)fold=(fold^PLAIN[12+i])*16777619u;
   R[0x400+idx*2]=(uint8_t)got;R[0x401+idx*2]=(uint8_t)(got>>8);
   for(unsigned j=0;j<4;j++)R[0x450+j]=(uint8_t)(fold>>(8*j));
   R[4]=(uint8_t)(idx+1);R[3]++;good=1;ack();break;
  }
  if(!good){R[0]=0xef;for(;;){}}
 }
 for(unsigned i=0;i<20;i++)R[0x480+i]=PLAIN[12+i];
 R[0]=0x71;while(MMIO(GPIO)&(1u<<11)){}
#ifdef GENERATED_PLAYDATE_RECIPROCAL
 R[0]=0x72;playdate_transmit(session);
#ifdef GENERATED_PLAYDATE_PHASES
 playdate_later(session);
#endif
#endif
 #ifndef GENERATED_PLAYDATE_PHASES
 R[0]=0xa4;
 #endif
 for(;;){}
}

#ifdef GENERATED_PLAYDATE_RECIPROCAL
static int peer_ack(void){
 unsigned n=line();
 if(n==5&&R[0x40]=='A'&&R[0x41]=='C'&&R[0x42]=='K'&&R[0x43]==13)return 1;
 if(n==5&&R[0x40]=='N'&&R[0x41]=='A'&&R[0x42]=='K'&&R[0x43]==13)return 0;
 R[0]=0xe2;for(;;){}
}
static const uint8_t outtail[20]={0,0,2,0,0x78,0x56,0x34,0x12,0x12,0x34,0x56,0x78,3,0,0,0,5,15,0,0};
static void playdate_transmit(uint32_t session){
 const char cmd[]="PKT 131092\r\n";for(unsigned i=0;i<sizeof cmd-1;i++)put((uint8_t)cmd[i]);
 if(!peer_ack()){R[0]=0xe2;for(;;){}}
 uint32_t fold=2166136261u;
 for(unsigned idx=0;idx<33;idx++){
  unsigned len=idx<32?4096:20;int good=0;
  uint32_t nonce=0x91827300u+idx;
  for(unsigned i=0;i<4;i++){RAW[i]=(uint8_t)(nonce>>(8*i));PLAIN[i]=(uint8_t)(session>>(8*i));}
  PLAIN[4]='T';PLAIN[5]='C';PLAIN[6]='P';PLAIN[7]=1;PLAIN[8]=(uint8_t)idx;PLAIN[9]=(uint8_t)(255-idx);
  for(unsigned i=0;i<len;i++){unsigned off=idx*4096u+i;uint8_t v=idx<32?(uint8_t)(off*53u+(off>>7)+79u):outtail[i];PLAIN[12+i]=v;fold=(fold^v)*16777619u;}
  uint16_t check=crc(PLAIN+12,len);PLAIN[10]=(uint8_t)check;PLAIN[11]=(uint8_t)(check>>8);
  for(unsigned attempt=0;attempt<3;attempt++){
   uint8_t key[32];key_for_nonce(key);
   for(unsigned i=0;i<4;i++)put(RAW[i]);
   for(unsigned i=0;i<len+12;i++){unsigned k=i&31;put(PLAIN[i]^key[k]);key[k]=(uint8_t)(key[k]*2+1);}
   if(peer_ack()){good=1;break;}R[6]++;
  }
  if(!good){R[0]=0xe3;for(;;){}}
  R[5]=(uint8_t)(idx+1);R[0x500+2*idx]=(uint8_t)check;R[0x501+2*idx]=(uint8_t)(check>>8);
  for(unsigned j=0;j<4;j++)R[0x550+j]=(uint8_t)(fold>>(8*j));
 }
 for(unsigned i=0;i<20;i++)R[0x580+i]=outtail[i];
}

#ifdef GENERATED_PLAYDATE_PHASES
static void line_out(const char *s){while(*s)put((uint8_t)*s++);}
static int line_is(const char *s){unsigned n=line(),i=0;while(s[i])i++;if(n!=i)return 0;for(unsigned j=0;j<n;j++)if(R[0x40+j]!=(uint8_t)s[j])return 0;return 1;}
static void phase_fail(void){R[0]=0xe5;for(;;){}}
static void playdate_later(uint32_t session){
 R[0]=0x73;packet(2,1,session,0);
 if(DATA[0]!=7||DATA[1]!=0)phase_fail();R[0x5a0]=DATA[0];R[0x5a1]=DATA[1];
 packet(4,1,session,0);
 if(DATA[0]>3||DATA[1]!=0||DATA[2]>1||DATA[3]!=0)phase_fail();
 for(unsigned i=0;i<4;i++)R[0x5a2+i]=DATA[i];
 if(!DATA[2]){R[0]=0xa5;return;}
 R[0]=0x74;
 while((MMIO(GPIO)&((1u<<11)|(1u<<10)))!=((1u<<11)|(1u<<10))){}
 while((MMIO(GPIO)&((1u<<11)|(1u<<10)))==((1u<<11)|(1u<<10))){}
 uint32_t choice=MMIO(GPIO)&((1u<<11)|(1u<<10));
 if(!choice)phase_fail();
 uint8_t approve=(choice&(1u<<11))==0;
 R[0x5a6]=approve+1;line_out(approve?"BREED 1\r\n":"BREED 0\r\n");
 line_out("SYNC 1\r\n");if(!line_is("SYNC 1\r\n"))phase_fail();R[0x5a7]=1;
 packet(4,1,session,0);
 if(DATA[0]>4||DATA[1]!=0||DATA[2]>1||DATA[3]!=0||(!approve&&DATA[0]==4))phase_fail();
 for(unsigned i=0;i<4;i++)R[0x5a8+i]=DATA[i];
 if(DATA[0]==4){
  R[0]=0x75;if(!line_is("SYNC 2\r\n"))phase_fail();line_out("SYNC 2\r\n");R[0x5ac]=1;
 }
 R[0]=0xa6;
}
#endif

#endif

#endif

// Generated-only recipient of three distinct TCP packets: first session
// setup (type 0x13 / session id, 2-byte dummy), then type 3 transport test
// 36 payload bytes, real CRC, followed by a local explicit B for scratch flash.
__attribute__((section(".text.entry"),used,noreturn)) void entry(void){
#ifdef GENERATED_PLAYDATE
 R[0]=0x10;const uint32_t session=packet(2,0x11,0,1);playdate_receive(session);for(;;){}
#elif defined(GENERATED_GIFT)
 R[0]=0x10;const uint32_t session=packet(2,0x12,0,1);
 packet(4,0x02,session,0);
 for(unsigned i=0;i<4;i++)R[0x2c0+i]=DATA[i];
 extern void generated_gift_send(unsigned len,uint32_t session,uint32_t nonce,uint16_t value);
 generated_gift_send(4,session,0x10293848u,2);R[0]=0x61;
 packet(2,0x02,session,0);
 R[0x2c4]=DATA[0];R[0x2c5]=DATA[1];
 unsigned n=line();const uint8_t echo_req[]={'E','C','H','O',' ','R','E','Q',13,10};
 if(n!=sizeof echo_req){R[0]=0xf1;for(;;){}}
 for(unsigned i=0;i<n;i++)if(R[0x40+i]!=echo_req[i]){R[0]=0xf1;for(;;){}}
 echo();R[0]=0x62;
 while(MMIO(GPIO)&(1u<<11)){}
 generated_gift_send(2,session,0x10293849u,456);R[0]=0xa3;
 for(;;){}
#else
 R[0]=0x10;const uint32_t session=packet(2,0x13,0,1);packet(36,0x03,session,0);
 while(MMIO(GPIO)&(1u<<11)){}
 R[0]=0xb1;
 MMIO(FLASH)=RADDR+0x220;MMIO(FLASH+4)=36;MMIO(FLASH+12)=SCRATCH;MMIO(FLASH+8)=1;
 MMIO(FLASH)=RADDR+0x280;MMIO(FLASH+8)=3;R[0]=0xa2;
 for(;;){}
#endif
}
#ifdef GENERATED_GIFT
static void expect_ack(void){
 unsigned n=line();
 if(n!=5||R[0x40]!='A'||R[0x41]!='C'||R[0x42]!='K'||R[0x43]!=13){R[0]=0xf2;for(;;){}}
}
void generated_gift_send(unsigned len,uint32_t session,uint32_t nonce,uint16_t value){
 put('P');put('K');put('T');put(' ');put((uint8_t)('0'+len));put(13);put(10);expect_ack();
 for(unsigned i=0;i<4;i++){RAW[i]=(uint8_t)(nonce>>(8*i));PLAIN[i]=(uint8_t)(session>>(8*i));}
 PLAIN[4]='T';PLAIN[5]='C';PLAIN[6]='P';PLAIN[7]=0x02;PLAIN[8]=0;PLAIN[9]=255;
 for(unsigned i=0;i<len;i++)PLAIN[12+i]=i<2?(uint8_t)(value>>(i*8)):0;
 uint16_t check=crc(PLAIN+12,len);PLAIN[10]=(uint8_t)check;PLAIN[11]=(uint8_t)(check>>8);
 uint8_t key[32];key_for_nonce(key);
 for(unsigned i=0;i<4;i++)put(RAW[i]);
 for(unsigned i=0;i<len+12;i++){unsigned k=i&31;put(PLAIN[i]^key[k]);key[k]=(uint8_t)(key[k]*2+1);}
 expect_ack();
}
#endif
