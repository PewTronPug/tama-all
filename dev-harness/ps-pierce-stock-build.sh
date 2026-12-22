#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
archive="$root/normal-color/color-clock-source.tar.gz";printf '%s  %s\n' b37a61d88dc39425ac915f84d08099d4b1ed160627460f6e53176819f2098209 "$archive" |sha256sum -c
zig=${ZIG:-zig};[[ "$("$zig" version)" == 0.15.2 && "$#" == 1 && "$1" == /* ]]
tmp=$(mktemp -d);trap 'rm -rf -- "$tmp"' EXIT
tar -xf "$archive" -C "$tmp" ./third_party/tama/ ./native/web_tama.c ./clock-prototype/phone-core.c
cp "$root/dev-harness/ps-pierce-stock-hook.inc" "$tmp/third_party/tama/"
python - "$tmp/third_party/tama/tc_periph.c" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text()
for old,new in [('TC_SRAM static void cmu_recalc(Emu *e)', '#include "ps-pierce-stock-hook.inc"\n\nTC_SRAM static void cmu_recalc(Emu *e)'),('void periph_write32(Emu *e, uint32_t a, uint32_t v)\n{','void periph_write32(Emu *e, uint32_t a, uint32_t v)\n{\n    if(ps_stock_write(e,a,v))return;'),('uint32_t periph_read32(Emu *e, uint32_t a)\n{','uint32_t periph_read32(Emu *e, uint32_t a)\n{\n    ps_stock_read(e,a);'),('void periph_write8(Emu *e, uint32_t a, uint8_t v)\n{','void periph_write8(Emu *e, uint32_t a, uint8_t v)\n{\n    ps_stock_select(e,a,v);')]:
 assert s.count(old)==1;s=s.replace(old,new,1)
p.write_text(s)
PY
core="$tmp/clock-prototype/phone-core.c"
sed -i 's/^EX uint32_t color_save(/static uint32_t lab_saved(/;s/^EX int color_restore(/static int lab_restore(/' "$core"
printf '\n' >>"$core";cat "$root/dev-harness/ps-pierce-stock-sidecar.inc" >>"$core"
flags=();for n in open media_input flags mount eject received offered data_reads save restore tick;do flags+=("-Wl,--export=ps_stock_$n");done
for n in rom digest blob max cycles keys frame;do flags+=("-Wl,--export=color_$n");done
if [[ "${PS_STOCK_GENERATED:-0}" == 1 ]];then flags+=(-DPS_STOCK_GENERATED -UNDEBUG "-ffile-prefix-map=$tmp=." "-ffile-prefix-map=$root=." -Wl,--export=ps_stock_probe -Wl,--export=ps_stock_probe_prepare);fi
export ZIG_GLOBAL_CACHE_DIR=${ZIG_GLOBAL_CACHE_DIR:-$tmp/global} ZIG_LOCAL_CACHE_DIR="$tmp/local"
"$zig" cc -target wasm32-wasi -O3 -DRTC_MS -mexec-model=reactor -Wl,-z,stack-size=1048576 -Wl,--strip-all "${flags[@]}" "$core" -o "$1"
sha256sum "$1"
