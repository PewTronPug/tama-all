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
# Reuse the exact synthetic record generator from the upstream placement lab.
sed '/static long generated_meal_only/,$d' dev-harness/ps-dlc-placement-lab.c >"$tmp/generate.c"
cat >>"$tmp/generate.c" <<'C'
int main(int n,char **v){
 assert(n==3);
 uint8_t record[0x60], *parsed=NULL, *img=malloc(DLC_IMAGE_SIZE); assert(img);
 size_t len=0; char err[DLC_ERR_MAX];
 const DlcDevice *d=dlc_device_find("ps");
 assert(dlc_device_check(d,stderr));
 fixture_record(record,sizeof record);
 FILE *f=fopen(v[1],"wb"); assert(f); assert(fwrite(record,1,sizeof record,f)==sizeof record); assert(!fclose(f));
 assert(dlc_extract_payload(v[1],&parsed,&len,err,sizeof err)==0&&len==sizeof record);
 memset(img,0xff,DLC_IMAGE_SIZE);
 img[0x400000]=0;img[0x400001]=2;img[0x400002]=0;img[0x400003]=2;
 int kind=-1;const char *label=NULL;
 dlc_route(d,parsed[0x4e],parsed[0x50],"generated",parsed[0x51],parsed,len,&label,&kind);
 assert(kind==0&&dlc_kind(d,kind)->base==0x5a0000);
 assert(dlc_place_at(d,img,kind,0,parsed,len)==0x5a0000);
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
 if(!opened||edition!=13||m->cycles)return 0;
 for(size_t i=0;i<0x800;i++)if(flash[0x5a0000+i]!=0xff)return 0;
 memcpy(flash+0x5a0000,generated,sizeof generated);return 1;
}
C
sed -i 's/color_clock color_sound;/color_clock color_sound fixture_input fixture_rtc fixture_apply;/' "$tmp/clock-prototype/build-phone.sh"
export ZIG="$zig" ZIG_LOCAL_CACHE_DIR="$tmp/cache" ZIG_GLOBAL_CACHE_DIR="${ZIG_GLOBAL_CACHE_DIR:-$tmp/global-cache}"
bash "$tmp/clock-prototype/build-phone.sh" "$tmp/probe.wasm"
cd "$root"
node dev-harness/ps-dlc-ccp1-native-test.mjs "$tmp"
node dev-harness/ps-ccp1-generated-planner-test.mjs "$tmp/baseline.generated" "$tmp/changed.generated" "$tmp/record"
if [[ -n "${CHROMIUM_RUN:-}${WEBKIT_RUN:-}" ]]; then
 python3 dev-harness/ps-ccp1-generated-planner-browser.py "$tmp"
fi

# Optional exact generated artifacts only for an enclosing disposable test.
if [[ -n "${2:-}" ]]; then
 [[ -d "$2" ]] || { echo 'Generated test output directory missing' >&2; exit 1; }
 cp --no-clobber "$tmp/baseline.generated" "$tmp/changed.generated" "$tmp/record" "$2/"
fi
