// Generated wave-three TCP connectionless diagnostic, not retail firmware.
// Reference: GMMan tama-para-research, 3fe2cc57835895c5797ae01db347ce7202287e7b,
// protocols/tcp.md, connectionless packet format. Zero delimiting is the
// generated test harness framing convention; no stock capture is claimed.
#include <stdint.h>
#define MMIO(a) (*(volatile uint32_t*)(uintptr_t)(a))
#define UART 0x4000b000u
#define GPIO 0x40018000u
#define R ((volatile uint8_t*)(uintptr_t)0x18005000u)
#define ENC (R+0x100)
#define DEC (R+0x300)
#define OUT (R+0x500)
#define SESSION 0x13572468u
static uint8_t get(void){while(!(MMIO(UART+0x14)&1u)){}return (uint8_t)MMIO(UART);}
static void put(uint8_t b){while(!(MMIO(UART+0x14)&(1u<<5))){}MMIO(UART)=b;}
static uint16_t sum(const volatile uint8_t*p,unsigned n){uint16_t s=0;for(unsigned i=0;i<n;i++)s+=p[i];return s;}
static uint32_t le32(const volatile uint8_t*p){return (uint32_t)p[0]|(uint32_t)p[1]<<8|(uint32_t)p[2]<<16|(uint32_t)p[3]<<24;}
#ifdef GENERATED_COBS_NEGOTIATED
// Normal TCP session capability exchange, source-backed. The transition
// after ACK 1 is a generated convention, not a stock minigame capture.
#define RAW (R+0x900)
#define PLAIN (R+0x940)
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

static int line_matches(const uint8_t *p,unsigned n){
 for(unsigned i=0;i<n;i++){if(get()!=p[i])return 0;}return 1;
}
static void send_ascii(const uint8_t*p,unsigned n){for(unsigned i=0;i<n;i++)put(p[i]);}
static int negotiate(void){
 const uint8_t cmd[]={'P','K','T',' ','2',13,10},ack[]={'A','C','K',13,10},cap[]={'A','C','K',' ','1',13,10};
 uint8_t key[32];
 #ifdef GENERATED_COBS_INITIATOR
 send_ascii(cmd,sizeof cmd);if(!line_matches(ack,sizeof ack))return 0;
 const uint32_t nonce=0x10293846u;
 for(unsigned i=0;i<4;i++){RAW[i]=(uint8_t)(nonce>>(8*i));PLAIN[i]=(uint8_t)(SESSION>>(8*i));}
 PLAIN[4]='T';PLAIN[5]='C';PLAIN[6]='P';PLAIN[7]=0x30;PLAIN[8]=0;PLAIN[9]=255;PLAIN[12]=0x67;PLAIN[13]=0x89;
 uint16_t c=crc(PLAIN+12,2);PLAIN[10]=(uint8_t)c;PLAIN[11]=(uint8_t)(c>>8);
 key_for_nonce(key);for(unsigned i=0;i<4;i++)put(RAW[i]);
 for(unsigned i=0;i<14;i++){unsigned j=i&31;put(PLAIN[i]^key[j]);key[j]=(uint8_t)(key[j]*2+1);}
 if(!line_matches(cap,sizeof cap))return 0;
 #else
 if(!line_matches(cmd,sizeof cmd))return 0;send_ascii(ack,sizeof ack);
 for(unsigned i=0;i<18;i++)RAW[i]=get();key_for_nonce(key);
 for(unsigned i=0;i<14;i++){unsigned j=i&31;PLAIN[i]=RAW[4+i]^key[j];key[j]=(uint8_t)(key[j]*2+1);}
 uint16_t c=crc(PLAIN+12,2);
 if(le32(PLAIN)!=SESSION||PLAIN[4]!='T'||PLAIN[5]!='C'||PLAIN[6]!='P'||PLAIN[7]!=0x30||PLAIN[8]!=0||PLAIN[9]!=255||c!=(uint16_t)(PLAIN[10]|(uint16_t)PLAIN[11]<<8))return 0;
 send_ascii(cap,sizeof cap);
 #endif
 R[6]=1;return 1;
}
#endif
static unsigned read_frame(void){
 unsigned n=0,overflow=0;
 for(;;){uint8_t v=get();if(!v)break;if(n<257)ENC[n++]=v;else overflow=1;}
 if(overflow||!n)return 0;
 unsigned i=0,k=0;
 while(i<n){unsigned code=ENC[i++];if(!code||i+code-1>n||k+code-1>255)return 0;
  for(unsigned j=1;j<code;j++)DEC[k++]=ENC[i++];
  if(code!=255&&i<n){if(k>=255)return 0;DEC[k++]=0;}
 }
 return k;
}
static void send_frame(const uint8_t*p,unsigned n){
 uint16_t s=0;
 for(unsigned i=0;i<n;i++){DEC[i+8]=p[i];s+=p[i];}
 for(unsigned i=0;i<4;i++)DEC[i]=(uint8_t)(SESSION>>(8*i));
 DEC[4]=(uint8_t)s;DEC[5]=(uint8_t)(s>>8);DEC[6]=DEC[7]=0;
 unsigned len=n+8,off=1,codeoff=0,code=1;
 for(unsigned i=0;i<len;i++){
   if(!DEC[i]){OUT[codeoff]=(uint8_t)code;codeoff=off++;code=1;}
   else{OUT[off++]=DEC[i];if(++code==255){OUT[codeoff]=(uint8_t)code;codeoff=off++;code=1;}}
 }
 OUT[codeoff]=(uint8_t)code;
 for(unsigned i=0;i<off;i++)put(OUT[i]);put(0);
}
static int is_echo(unsigned n){
 const uint8_t echo[]={'E','C','H','O','R','Q'};
 if(n!=14)return 0;
 for(unsigned i=0;i<6;i++)if(DEC[i+8]!=echo[i])return 0;
 return 1;
}
#ifdef GENERATED_COBS_INITIATOR
static int check_reply(unsigned n,const uint8_t *p,unsigned len){
 if(n!=len+8||le32(DEC)!=SESSION||DEC[6]||DEC[7]||sum(DEC+8,len)!=(uint16_t)(DEC[4]|(uint16_t)DEC[5]<<8))return 0;
 for(unsigned i=0;i<len;i++)if(DEC[8+i]!=p[i])return 0;
 return 1;
}
__attribute__((section(".text.entry"),used,noreturn)) void entry(void){
 const uint8_t req[]={'E','C','H','O','R','Q'},rep[]={'E','C','H','O','R','P'},reply[]={0x47,0,0x49,0x46,0x54,0,0xff};
 R[0]=0x10;
#ifdef GENERATED_COBS_NEGOTIATED
 if(!negotiate()){R[0]=0xf3;for(;;){}}
#endif
 send_frame(req,sizeof req);
 if(!check_reply(read_frame(),rep,sizeof rep)){R[0]=0xf1;for(;;){}}
 R[0]=0x51;
 while(MMIO(GPIO)&(1u<<11)){}
 uint8_t data[247];for(unsigned i=0;i<247;i++)data[i]=(uint8_t)(i*37u+23u);
 R[0]=0x52;send_frame(data,sizeof data);
 if(!check_reply(read_frame(),reply,sizeof reply)){R[0]=0xf2;for(;;){}}
 for(unsigned i=0;i<sizeof reply;i++)R[0x700+i]=DEC[8+i];
 R[0]=0xa3;for(;;){}
}
#else
__attribute__((section(".text.entry"),used,noreturn)) void entry(void){
 R[0]=0x10; // generated receiver starts in an explicitly selected mode
#ifdef GENERATED_COBS_NEGOTIATED
 if(!negotiate()){R[0]=0xf3;for(;;){}}
#endif
 for(;;){
   unsigned n=read_frame();
   if(n<8||n>255){R[1]++;continue;}
   if(le32(DEC)!=SESSION){R[2]++;continue;}
   if(DEC[6]||DEC[7]||sum(DEC+8,n-8)!=(uint16_t)(DEC[4]|(uint16_t)DEC[5]<<8)){R[3]++;continue;}
   if(is_echo(n)){
      const uint8_t echo[]={'E','C','H','O','R','P'};
      R[4]++;send_frame(echo,6);continue;
   }
   if(n!=255){R[1]++;continue;}
   // 247 generated bytes with embedded zeroes; arbitrary stock payloads are
   // never dispatched. Copy into distinct native RAM for exact observation.
   unsigned valid=1;for(unsigned i=0;i<247;i++)if(DEC[8+i]!=(uint8_t)(i*37u+23u))valid=0;
   if(!valid){R[3]++;continue;}
   for(unsigned i=0;i<247;i++)R[0x700+i]=DEC[8+i];
   R[0]=0xa1;R[5]++;
   while(MMIO(GPIO)&(1u<<11)){}
   const uint8_t reply[]={0x47,0,0x49,0x46,0x54,0,0xff};
   send_frame(reply,sizeof reply);R[0]=0xa2;
   for(;;){}
 }
}

#endif
