// Generated flash only. External GPL-3.0 upstream is built in scratch.
#include "dlc.h"
#include <assert.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

static void fixture_record(uint8_t *r,size_t n){
 memset(r,0,n);memcpy(r,"TAMAGO",6);r[7]='X';memcpy(r+0x34,"generated",9);
 for(unsigned i=0;i<4;i++)r[0x48+i]=(uint8_t)(n>>(24-8*i));
 r[0x4e]=0x81;r[0x50]=0x02;r[0x51]=0x01;
 unsigned sum=0;for(size_t i=0;i<n-2;i++)sum+=r[i];
 r[n-2]=(uint8_t)(sum>>8);r[n-1]=(uint8_t)sum;
}

static long generated_meal_only(const DlcDevice *d,uint8_t *img,size_t size,const uint8_t *r,size_t len){
 if(d!=dlc_device_find("ps")||size!=DLC_IMAGE_SIZE||len<0x60)return -1;
 int kind=-1;const char *label=NULL;char id[DLC_ID_MAX];
 dlc_parse_header(r,len,NULL,id,sizeof id,NULL,0);
 dlc_route(d,r[0x4e],r[0x50],id,r[0x51],r,len,&label,&kind);
 const DlcKind *k=dlc_kind(d,kind);DlcSlot slot;
 if(kind!=0||!k||len>k->slotsz||dlc_store_slots(d,img,kind,&slot,1)!=1||
    slot.slot!=0||slot.occupied||slot.off<0||(size_t)slot.off>size||
    k->slotsz>size-(size_t)slot.off)return -1;
 // Upstream validates only the bytes written. Refuse even a nonblank tail.
 for(size_t i=0;i<k->slotsz;i++)if(img[slot.off+i]!=0xFF)return -1;
 return dlc_place_at(d,img,kind,slot.slot,r,len);
}
int main(int argc,char **argv){
 assert(argc==2);const DlcDevice *ps=dlc_device_find("ps"),*idl=dlc_device_find("idl");
 assert(dlc_device_check(ps,stderr)&&dlc_device_check(idl,stderr));
 assert(dlc_kind(ps,0)->base==0x5a0000&&dlc_kind(idl,0)->base==0x590000);
 const size_t off=dlc_kind(ps,0)->base, capacity=DLC_IMAGE_SIZE;
 uint8_t *img=malloc(capacity);assert(img);memset(img,0xff,capacity);
 uint8_t sample[0x60], oversized[0x801],*parsed=NULL;size_t len=0;char err[DLC_ERR_MAX];
 fixture_record(sample,sizeof sample);
 FILE *f=fopen(argv[1],"wb");assert(f);assert(fwrite(sample,1,sizeof sample,f)==sizeof sample);assert(!fclose(f));
 assert(!dlc_extract_payload(argv[1],&parsed,&len,err,sizeof err));
 assert(len==sizeof sample&&!memcmp(sample,parsed,len));
 assert(generated_meal_only(idl,img,capacity,parsed,len)==-1);
 assert(generated_meal_only(ps,img,capacity-1,parsed,len)==-1);
 fixture_record(oversized,sizeof oversized);
 assert(dlc_place_at(ps,img,0,0,oversized,sizeof oversized)==-1);
 assert(dlc_place_at(ps,img,0,-1,parsed,len)==-1);
 assert(dlc_place_at(ps,img,0,20,parsed,len)==-1);
 img[off+len]=0;
 assert(generated_meal_only(ps,img,capacity,parsed,len)==-1&&img[off+len]==0&&img[off]==0xff);
 img[off+len]=0xff;img[off]=0;
 assert(dlc_place_at(ps,img,0,0,parsed,len)==-1&&img[off]==0);
 img[off]=0xff;
 assert(generated_meal_only(ps,img,capacity,parsed,len)==(long)off);
 assert(dlc_place_at(ps,img,0,0,parsed,len)==-1);
 DlcSlot slot;assert(dlc_store_slots(ps,img,0,&slot,1)==1&&slot.occupied&&!strcmp(slot.id,"generated")&&!strcmp(slot.name,"X"));
 for(size_t i=0;i<capacity;i++)assert(img[i]==((i>=off&&i<off+len)?parsed[i-off]:0xff));
 sample[sizeof sample-1]^=1;
 f=fopen(argv[1],"wb");assert(f);assert(fwrite(sample,1,sizeof sample,f)==sizeof sample);assert(!fclose(f));
 free(parsed);assert(dlc_extract_payload(argv[1],&parsed,&len,err,sizeof err)<0&&!parsed&&!len);
 free(img);
 puts("SYNTHETIC TEST ONLY: P's upstream meal route, exact 96-byte placement, slot metadata, isolation and fail-closed negatives passed. No guest acceptance or unlock.");
}
