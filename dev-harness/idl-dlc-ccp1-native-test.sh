#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
root=$PWD
upstream=$(cd -- "${1:?Supply local maragotchi/tamaemu Git checkout}" && pwd)
commit=7a068d0dc8a19cb72b5d3b62e1a20dc7e0bf6ce9
[[ $(git -C "$upstream" rev-parse "$commit^{commit}") == "$commit" ]]
printf '%s\n' 'b37a61d88dc39425ac915f84d08099d4b1ed160627460f6e53176819f2098209  normal-color/color-clock-source.tar.gz' | sha256sum -c
zig=${ZIG:-zig}
[[ "$("$zig" version)" == 0.15.2 ]]
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
for path in LICENSE tools/dlc.h tools/dlc.c; do
 git -C "$upstream" show "$commit:$path" >"$tmp/${path##*/}"
done
# Independent iD L record and temporary image; no P’s fixture admitted.
cat >"$tmp/generate.c" <<'C'
#include "dlc.h"
#include <assert.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
static void fixture_record(uint8_t *r,size_t n){
 memset(r,0,n);memcpy(r,"TAMAGO",6);
 const char name[]="IDL LAB";
 for(unsigned i=0;i<sizeof name-1;i++)r[7+2*i]=(uint8_t)name[i];
 memcpy(r+0x34,"idl_lab_meal",12);
 for(unsigned i=0;i<4;i++)r[0x48+i]=(uint8_t)(n>>(24-8*i));
 r[0x4e]=0x81;r[0x50]=0x02;r[0x51]=0x01;
 unsigned sum=0;for(size_t i=0;i<n-2;i++)sum+=r[i];
 r[n-2]=(uint8_t)(sum>>8);r[n-1]=(uint8_t)sum;
}
static long place_idl_meal(const DlcDevice *d,uint8_t *img,const uint8_t *r,size_t n){
 if(d!=dlc_device_find("idl")||n!=0x60)return -1;
 int kind=-1;const char *label=NULL;char id[DLC_ID_MAX],name[DLC_NAME_MAX];
 dlc_parse_header(r,n,NULL,id,sizeof id,name,sizeof name);
 if(strcmp(id,"idl_lab_meal")||strcmp(name,"IDL LAB"))return -1;
 dlc_route(d,r[0x4e],r[0x50],id,r[0x51],r,n,&label,&kind);
 DlcSlot first;const DlcKind *k=dlc_kind(d,kind);
 if(kind!=0||!k||k->slotsz!=0x800||dlc_store_slots(d,img,kind,&first,1)!=1||
    first.occupied||first.off!=0x590000)return -1;
 for(size_t i=0;i<k->slotsz;i++)if(img[first.off+i]!=0xff)return -1;
 return dlc_place_at(d,img,kind,first.slot,r,n);
}
int main(int n,char **v){
 assert(n==3);
 uint8_t record[0x60], *parsed=NULL, *img=malloc(DLC_IMAGE_SIZE); assert(img);
 size_t len=0; char err[DLC_ERR_MAX];
 const DlcDevice *d=dlc_device_find("idl");
 assert(dlc_device_check(d,stderr));
 fixture_record(record,sizeof record);
 FILE *f=fopen(v[1],"wb"); assert(f); assert(fwrite(record,1,sizeof record,f)==sizeof record); assert(!fclose(f));
 assert(dlc_extract_payload(v[1],&parsed,&len,err,sizeof err)==0&&len==sizeof record);
 memset(img,0xff,DLC_IMAGE_SIZE);
 img[0x400000]=0;img[0x400001]=4;img[0x400002]=0;img[0x400003]=2;
 assert(place_idl_meal(dlc_device_find("ps"),img,parsed,len)==-1);
 uint8_t wrong[0x60];memcpy(wrong,parsed,len);wrong[0x51]=0;
 assert(place_idl_meal(d,img,wrong,len)==-1);
 memcpy(wrong,parsed,len);wrong[0x50]=0x0D;wrong[0x51]=2;
 assert(place_idl_meal(d,img,wrong,len)==-1);
 img[0x590800-1]=0;
 assert(place_idl_meal(d,img,parsed,len)==-1&&img[0x590000]==0xff);
 img[0x590800-1]=0xff;
 assert(place_idl_meal(d,img,parsed,len)==0x590000);
 assert(place_idl_meal(d,img,parsed,len)==-1);
 f=fopen(v[2],"wb");assert(f);assert(fwrite(img,1,DLC_IMAGE_SIZE,f)==DLC_IMAGE_SIZE);assert(!fclose(f));
 free(parsed);free(img);return 0;
}
C
"${CC:-gcc}" -std=c11 -O1 -g -fsanitize=undefined -fno-sanitize-recover=all -I"$tmp" "$tmp/generate.c" "$tmp/dlc.c" -o "$tmp/gen"
"$tmp/gen" "$tmp/record" "$tmp/placed"
tar -xf normal-color/color-clock-source.tar.gz -C "$tmp"
cat >>"$tmp/clock-prototype/phone-core.c" <<'C'
/* Isolated probe: copy a generated record into one blank slot, keeping ROM immutable. */
static uint8_t generated[0x60];
EX uint8_t *fixture_input(void){return generated;}
EX void fixture_rtc(void){periph_rtc_set(m,1700000000u);}
EX int fixture_apply(void){
 if(!opened||edition!=12||m->cycles)return 0;
 for(size_t i=0;i<0x800;i++)if(flash[0x590000+i]!=0xff)return 0;
 memcpy(flash+0x590000,generated,sizeof generated);return 1;
}
C
sed -i 's/color_clock color_sound;/color_clock color_sound fixture_input fixture_rtc fixture_apply;/' "$tmp/clock-prototype/build-phone.sh"
export ZIG="$zig" ZIG_LOCAL_CACHE_DIR="$tmp/cache" ZIG_GLOBAL_CACHE_DIR="${ZIG_GLOBAL_CACHE_DIR:-$tmp/global-cache}"
bash "$tmp/clock-prototype/build-phone.sh" "$tmp/probe.wasm"
cd "$root"
node dev-harness/idl-dlc-ccp1-native-test.mjs "$tmp"
node dev-harness/idl-ccp1-generated-planner-test.mjs "$tmp/baseline.generated" "$tmp/changed.generated" "$tmp/record" "$tmp/ps-baseline.generated" "$tmp/ps-record.generated"
if [[ -n "${CHROMIUM_RUN:-}${WEBKIT_RUN:-}" ]]; then
 python3 dev-harness/idl-ccp1-generated-planner-browser.py "$tmp"
fi

# Optional exact generated artifacts only for an enclosing disposable test.
if [[ -n "${2:-}" ]]; then
 [[ -d "$2" ]] || { echo 'Generated test output directory missing' >&2; exit 1; }
 cp --no-clobber "$tmp/baseline.generated" "$tmp/changed.generated" "$tmp/record" "$2/"
fi
