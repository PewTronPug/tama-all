#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
here="$root/t7-local/source";archive="$root/pkg/pocketpet-v53-corresponding-source.tar.gz"
printf '%s  %s\n' c917a5f6b0e83d189974dbe25f7e5f1059cd9a37f11d7768fe2c160752c25f4b "$archive" |sha256sum -c
zig=${ZIG:-zig};[[ "$("$zig" version)" == 0.15.2 && "$#" == 1 && "$1" == /* ]]
tmp=$(mktemp -d);trap 'rm -rf -- "$tmp"' EXIT
tar -xzf "$archive" -C "$tmp" runtime-src/native runtime-src/third_party/t7
src="$tmp/runtime-src";c="$src/third_party/t7"
printf '%s  %s\n' ed748f5f196b906b2362d24b6cef429b94d827f3fd02703569a97bf93a3d081c "$c/t7_memory.c" |sha256sum -c
printf '%s  %s\n' ab0c74d2b170cbbe7229eccfb18cfc38a6cbe10e858b7f6d7fa3d86cf7edbeb6 "$c/t7.c" |sha256sum -c
export ZIG_GLOBAL_CACHE_DIR=${ZIG_GLOBAL_CACHE_DIR:-$tmp/global} ZIG_LOCAL_CACHE_DIR="$tmp/local"
for pair in t7:t7-checkpoint t7_cpu:t7-live-flags t7_eeprom:t7-eeprom-gate t7_sound:t7-sound-phase t7_memory:t7-spi-gate;do
 { cat "$c/${pair%%:*}.c"; printf '\n';cat "$here/${pair##*:}.inc"; } >"$tmp/${pair%%:*}.c"
done
# Wrap only the actual native interpreter call boundary. Existing scheduler,
# EEPROM, native RTC and sound paths are left intact. No direct step injection.
python - "$tmp/t7_memory.c" "$tmp/t7.c" "$tmp/t7_cpu.c" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text()
for signature, write in [('uint8_t T7_HOT t7_io_read(uint16_t addr)','false'),('void T7_HOT t7_io_write(uint16_t addr, uint8_t value)','true')]:
 signature+='\n{';assert s.count(signature)==1;s=s.replace(signature,signature+'\n friends_browser_note(addr,'+write+');')
p.write_text('#include "friends-browser-trace.h"\n'+s)
p=Path(sys.argv[2]);s=p.read_text();signature='void t7_release(void)\n{';assert s.count(signature)==1;p.write_text('#include "friends-browser-trace.h"\n'+s.replace(signature,signature+'\n friends_browser_cancel();'))
p=Path(sys.argv[3]);s=p.read_text();signature='uint8_t t7_cpu_step(void)\n{';assert s.count(signature)==1
s=s.replace(signature,'static uint8_t friends_original_cpu_step(void)\n{',1)
p.write_text('#include "friends-browser-trace.h"\n'+s+'\nuint8_t t7_cpu_step(void){friends_browser_enter();uint8_t c=friends_original_cpu_step();friends_browser_leave(c);return c;}\n')
PY
{ cat "$src/native/t7_adapter.c";printf '\n';cat "$here/t7-adapter-debt.inc"; } >"$tmp/t7_adapter.c"
{ cat "$here/sidecar-entry.c";printf '\n';cat "$root/dev-harness/friends-browser-trace-sidecar.inc"; } >"$tmp/t7_sidecar.c"
flags=()
for sym in t7_rom_buffer t7_buttons t7_lcd_rgba t7_identity_buffer t7_checkpoint_buffer t7_checkpoint_eeprom_buffer friends_trace_open friends_trace_start friends_trace_tick friends_trace_checkpoint friends_trace_restore friends_trace_running friends_trace_clear friends_trace_count friends_trace_drops friends_trace_cycles friends_trace_events;do flags+=("-Wl,--export=$sym");done
"$zig" cc -target wasm32-wasi -mexec-model=reactor -O2 -std=c11 -DT7_VIDEO_CYCLES -DT7_STOP -Wl,-z,stack-size=1048576 -Wl,--strip-all "${flags[@]}" "$tmp/t7_sidecar.c" "$root/dev-harness/friends-browser-trace.c" "$tmp"/{t7,t7_cpu,t7_eeprom,t7_sound,t7_memory,t7_adapter}.c "$c/figure_data.c" "$src"/native/{web_t7_host,web_t7}.c -I "$c" -I "$src/native" -I "$root/dev-harness" -o "$1"
sha256sum "$1"
