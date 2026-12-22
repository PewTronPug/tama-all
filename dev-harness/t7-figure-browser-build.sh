#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
here="$root/t7-local/source"
archive="$root/pkg/pocketpet-v53-corresponding-source.tar.gz"
printf '%s  %s\n' c917a5f6b0e83d189974dbe25f7e5f1059cd9a37f11d7768fe2c160752c25f4b "$archive" | sha256sum -c
zig=${ZIG:-zig}
[[ "$("$zig" version)" == 0.15.2 && "$#" == 1 && "$1" == /* ]]
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
tar -xzf "$archive" -C "$tmp" runtime-src/native runtime-src/third_party/t7
src="$tmp/runtime-src"; c="$src/third_party/t7"
export ZIG_GLOBAL_CACHE_DIR="${ZIG_GLOBAL_CACHE_DIR:-$tmp/zig-global}" ZIG_LOCAL_CACHE_DIR="$tmp/zig-local"
for pair in t7:t7-checkpoint t7_cpu:t7-live-flags t7_eeprom:t7-eeprom-gate t7_sound:t7-sound-phase t7_memory:t7-spi-gate; do
  { cat "$c/${pair%%:*}.c"; printf '\n'; cat "$here/${pair##*:}.inc"; } >"$tmp/${pair%%:*}.c"
done
printf '\n' >>"$tmp/t7_memory.c"
cat "$root/dev-harness/t7-figure-slot-adapter.inc" >>"$tmp/t7_memory.c"
{ cat "$src/native/t7_adapter.c"; printf '\n'; cat "$here/t7-adapter-debt.inc"; } >"$tmp/t7_adapter.c"
{ cat "$here/sidecar-entry.c"; printf '\n';cat "$root/dev-harness/t7-figure-browser-sidecar.inc"; } >"$tmp/t7_sidecar.c"
flags=()
if [[ "${T7_FIGURE_GENERATED_TEST:-0}" == 2 ]]; then
 python3 "$root/dev-harness/t7-figure-eeprom-program.py" "$tmp/t7-generated-figure-eeprom-program.inc"
 cat "$root/dev-harness/t7-generated-eeprom-gate.inc" >>"$tmp/t7_eeprom.c"
 cat "$root/dev-harness/t7-generated-figure-eeprom-checkpoint.inc" >>"$tmp/t7.c"
 cat "$root/dev-harness/t7-generated-figure-eeprom-sidecar.inc" >>"$tmp/t7_sidecar.c"
 flags+=(-UNDEBUG "-ffile-prefix-map=$tmp=." "-ffile-prefix-map=$root=.")
 for name in open revision marker dirty eeprom_state insert eject media_matches keys tick capture rtc battery frame restore;do flags+=("-Wl,--export=t7_generated_$name");done
else
if [[ "${T7_FIGURE_GENERATED_TEST:-0}" == 1 ]]; then flags+=(-UNDEBUG "-ffile-prefix-map=$tmp=." "-ffile-prefix-map=$root=.");fi
for sym in t7_rom_buffer t7_open_local t7_buttons t7_tick_microseconds t7_lcd_rgba t7_identity_buffer \
           t7_checkpoint_buffer t7_checkpoint_eeprom_buffer t7_capture_pair t7_restore_pair_once \
           t7_figure_input t7_figure_revision t7_figure_insert t7_figure_eject; do
 flags+=("-Wl,--export=$sym")
done
fi
if [[ "${T7_FIGURE_GENERATED_TEST:-0}" = 1 ]]; then
  cat "$root/dev-harness/t7-figure-lifecycle-probe.inc" >> "$tmp/t7_sidecar.c"
  flags+=("-Wl,--export=t7_figure_fixture_lifecycle")
fi
"$zig" cc -target wasm32-wasi -mexec-model=reactor -O2 -std=c11 -DT7_VIDEO_CYCLES -DT7_STOP \
 -Wl,-z,stack-size=1048576 -Wl,--strip-all "${flags[@]}" "$tmp/t7_sidecar.c" \
 "$tmp"/{t7,t7_cpu,t7_eeprom,t7_sound,t7_memory,t7_adapter}.c "$c/figure_data.c" \
 "$src"/native/{web_t7_host,web_t7}.c -I "$c" -I "$src/native" -o "$1"
sha256sum "$1"
