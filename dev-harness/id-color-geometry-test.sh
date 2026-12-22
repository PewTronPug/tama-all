#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
upstream=$(cd -- "${1:?Supply local maragotchi/tamaemu checkout}" && pwd)
commit=7a068d0dc8a19cb72b5d3b62e1a20dc7e0bf6ce9
archive=normal-color/color-clock-source.tar.gz
printf '%s  %s\n' b37a61d88dc39425ac915f84d08099d4b1ed160627460f6e53176819f2098209 "$archive"|sha256sum -c
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
for path in tools/dlc.c tools/dlc.h; do git -C "$upstream" show "$commit:$path" > "$tmp/${path##*/}"; done
cat >"$tmp/upstream-test.c" <<'C'
#include "dlc.h"
#include <assert.h>
int main(void){
 const DlcDevice *id=dlc_device_find("id"),*melody=dlc_device_find("id-melody");
 assert(dlc_device_check(id,stderr)&&dlc_device_check(melody,stderr));
 assert(dlc_image_size(id)==0x400000&&dlc_image_size(melody)==0x400000);
 assert(dlc_cat_off(id)==0x4f&&dlc_cat_off(melody)==0x4f);
 assert(id->reset_vec==0x00c907fa&&melody->reset_vec==0x00c939ea);
 int k=-1;const char *l=NULL;
 dlc_route(id,1,1,"",1,NULL,0,&l,&k);assert(k==0);
 dlc_route(id,1,1,"",3,NULL,0,&l,&k);assert(k==1);
 dlc_route(id,1,1,"",2,NULL,0,&l,&k);assert(k==-1);
 printf("Upstream iD/iD Melody: 4 MiB layouts, category 0x4f, neutral generated route fields only.\n");
}
C
"${CC:-gcc}" -std=c11 -fsanitize=undefined -fno-sanitize-recover=all -I"$tmp" "$tmp/upstream-test.c" "$tmp/dlc.c" -o "$tmp/upstream-test"
"$tmp/upstream-test"
node dev-harness/id-color-geometry-test.mjs
