#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
archive="$root/normal-color/color-clock-source.tar.gz"
printf '%s  %s\n' b37a61d88dc39425ac915f84d08099d4b1ed160627460f6e53176819f2098209 "$archive" | sha256sum -c
zig=${ZIG:-zig};[[ "$("$zig" version)" == 0.15.2 && "$#" == 1 && "$1" == /* ]]
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
tar -xf "$archive" -C "$tmp" ./third_party/tama/ ./native/web_tama.c ./clock-prototype/phone-core.c
periph="$tmp/third_party/tama/tc_periph.c"
printf '%s  %s\n' 1c8853407160c774817eb8be9c0154a9aba28afcfbc75749db9c839ed75b953c "$periph" |sha256sum -c
python3 - "$periph" "$root/dev-harness/plus-color-gpio-lab.inc" "$root/dev-harness/plus-color-gpio-host.inc" <<'PY'
from pathlib import Path
import sys
src, lab, host=map(Path,sys.argv[1:])
s=src.read_text()
fn='uint8_t periph_read8(Emu *e, uint32_t a)\n'
branch='if (e->dev.ir_gpio) v |= (uint8_t)(1u << e->dev.ir_gpio_rx_bit);'
assert s.count(fn)==s.count(branch)==1
src.write_text(s.replace(fn, lab.read_text()+'\n'+host.read_text()+'\n'+fn)
 .replace(branch,'if (e->dev.ir_gpio && plus_host_sample_high(e)) v |= (uint8_t)(1u << e->dev.ir_gpio_rx_bit);'))
PY
core="$tmp/clock-prototype/phone-core.c"
sed -i 's/^EX int color_open(/static int lab_open(/;s/^EX uint32_t color_save(/static uint32_t lab_save(/;s/^EX int color_restore(/static int lab_restore(/' "$core"
printf '\n' >>"$core"; cat "$root/dev-harness/plus-color-gpio-browser-sidecar.inc" >>"$core"
flags=()
if [[ "${PLUS_GENERATED_TEST:-0}" == 1 ]]; then flags+=(-UNDEBUG "-ffile-prefix-map=$tmp=." "-ffile-prefix-map=$root=.");fi
if [[ "${PLUS_GENERATED_TEST:-0}" == 1 ]];then
 printf '\n' >>"$core";cat "$root/dev-harness/plus-color-gpio-browser-probe.inc" >>"$core"
 flags+=(-Wl,--export=plus_fixture_prepare -Wl,--export=plus_fixture_run)
fi
for s in color_rom color_digest color_blob color_max color_tick color_keys color_frame color_cycles \
 plus_gpio_open plus_gpio_edge_input plus_gpio_schedule plus_gpio_state plus_gpio_observed plus_gpio_abort plus_gpio_save plus_gpio_restore;do flags+=("-Wl,--export=$s");done
export ZIG_GLOBAL_CACHE_DIR=${ZIG_GLOBAL_CACHE_DIR:-$tmp/zig-global} ZIG_LOCAL_CACHE_DIR=$tmp/zig-local
"$zig" cc -target wasm32-wasi -O3 -DRTC_MS -mexec-model=reactor -Wl,--strip-all -Wl,-z,stack-size=1048576 "${flags[@]}" "$core" -o "$1"
sha256sum "$1"
