#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
archive="$root/normal-color/color-clock-source.tar.gz"
printf '%s  %s\n' b37a61d88dc39425ac915f84d08099d4b1ed160627460f6e53176819f2098209 "$archive" | sha256sum -c
zig=${ZIG:-zig}
[[ "$("$zig" version)" == 0.15.2 && "$#" == 1 && "$1" == /* ]]
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
tar -xzf "$archive" -C "$tmp" ./third_party/tama/ ./native/web_tama.c ./clock-prototype/phone-core.c
cp "$root/dev-harness/color-ir-native-endpoint.inc" "$tmp/clock-prototype/"
core="$tmp/clock-prototype/phone-core.c"
sed -i 's/^EX uint32_t color_save(/static uint32_t lab_unchecked_save(/;s/^EX int color_restore(/static int lab_unchecked_restore(/' "$core"
printf '\n' >>"$core"
cat "$root/dev-harness/color-ir-browser-sidecar.inc" >>"$core"
flags=()
if [[ "${COLOR_IR_GENERATED_TEST:-0}" == 1 ]]; then flags+=(-UNDEBUG "-ffile-prefix-map=$tmp=." "-ffile-prefix-map=$root=.");fi
for s in color_rom color_digest color_blob color_max color_open color_cycles color_pc color_tick color_keys color_frame color_clock \
         color_ir_io color_ir_attach color_ir_offer color_ir_take color_ir_state color_ir_detach color_ir_quiet_save color_ir_quiet_restore; do
   flags+=("-Wl,--export=$s")
done
if [[ "${COLOR_IR_GENERATED_TEST:-0}" = 1 ]]; then
  cat "$root/dev-harness/color-ir-lifecycle-probe.inc" >> "$core"
  flags+=( "-Wl,--export=color_ir_fixture_rtc" "-Wl,--export=color_ir_fixture_lifecycle" "-Wl,--export=color_ir_fixture_overrun" )
fi
if [[ "${COLOR_IR_GENERATED_TEST:-0}" = 2 ]]; then
  cat "$root/dev-harness/color-ir-interactive-probe.inc" >> "$core"
  for s in connect advance guest_write guest_read disconnect; do
    flags+=("-Wl,--export=color_ir_fixture_$s")
  done
fi
export ZIG_GLOBAL_CACHE_DIR=${ZIG_GLOBAL_CACHE_DIR:-$tmp/zig-global}
export ZIG_LOCAL_CACHE_DIR=$tmp/zig-local
"$zig" cc -target wasm32-wasi -O3 -DRTC_MS -DTC_IRLINK -mexec-model=reactor -Wl,-z,stack-size=1048576 \
  -Wl,--strip-all "${flags[@]}" "$core" -o "$1"
sha256sum "$1"
