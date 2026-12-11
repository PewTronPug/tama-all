#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
archive="$root/pkg/pocketpet-v53-corresponding-source.tar.gz"
out="${1:?Pass a separate build output directory}"
mkdir -p "$out"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
tar -xzf "$archive" -C "$tmp" runtime-src/native runtime-src/third_party/t7
src="$tmp/runtime-src"; c="$src/third_party/t7"
export ZIG_GLOBAL_CACHE_DIR="$tmp/zig-global" ZIG_LOCAL_CACHE_DIR="$tmp/zig-local"
for pair in t7:t7-checkpoint t7_cpu:t7-live-flags t7_eeprom:t7-eeprom-gate t7_sound:t7-sound-phase t7_memory:t7-spi-gate; do
  { cat "$c/${pair%%:*}.c"; printf '\n'; cat "$here/${pair##*:}.inc"; } >"$tmp/${pair%%:*}.c"
done
{ cat "$src/native/t7_adapter.c"; printf '\n'; cat "$here/t7-adapter-debt.inc"; } >"$tmp/t7_adapter.c"
"${ZIG:-zig}" cc -target wasm32-wasi -mexec-model=reactor -O2 -std=c11 \
 -DT7_VIDEO_CYCLES -DT7_STOP -Wl,-z,stack-size=1048576 -Wl,--strip-debug \
 -Wl,--export=t7_rom_buffer,--export=t7_open_local,--export=t7_buttons,--export=t7_tick_microseconds \
 -Wl,--export=pp_web_t7_audio,--export=t7_lcd_rgba,--export=t7_native_backup,--export=t7_identity_buffer \
 -Wl,--export=t7_checkpoint_buffer,--export=t7_checkpoint_eeprom_buffer,--export=t7_capture_pair,--export=t7_restore_pair_once \
 "$here/sidecar-entry.c" "$tmp"/{t7,t7_cpu,t7_eeprom,t7_sound,t7_memory,t7_adapter}.c "$c/figure_data.c" \
 "$src"/native/{web_t7_host,web_t7}.c -I "$c" -I "$src/native" -o "$out/t7-local.wasm"
cp "$here/../local-entry.mjs" "$out/local-entry.mjs"
cp "$here/../t7-browser-core.mjs" "$out/t7-browser-core.mjs"
