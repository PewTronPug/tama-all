#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
here="$root/t7-local/source";archive="$root/pkg/pocketpet-v53-corresponding-source.tar.gz"
printf '%s  %s\n' c917a5f6b0e83d189974dbe25f7e5f1059cd9a37f11d7768fe2c160752c25f4b "$archive" | sha256sum -c
zig=${ZIG:-zig};[[ "$("$zig" version)" == 0.15.2 && "$#" == 1 && "$1" == /* ]]
tmp=$(mktemp -d);trap 'rm -rf -- "$tmp"' EXIT
tar -xzf "$archive" -C "$tmp" runtime-src/native runtime-src/third_party/t7
src="$tmp/runtime-src";c="$src/third_party/t7"
printf '%s  %s\n' ed748f5f196b906b2362d24b6cef429b94d827f3fd02703569a97bf93a3d081c "$c/t7_memory.c" | sha256sum -c
export ZIG_GLOBAL_CACHE_DIR=${ZIG_GLOBAL_CACHE_DIR:-$tmp/global} ZIG_LOCAL_CACHE_DIR="$tmp/local"
python3 "$root/dev-harness/friends-bff-native-pb3-program.py" "$tmp/friends-bff-pb3-program.inc"
for pair in t7:t7-checkpoint t7_cpu:t7-live-flags t7_eeprom:t7-eeprom-gate t7_sound:t7-sound-phase t7_memory:t7-spi-gate;do
 { cat "$c/${pair%%:*}.c"; printf '\n';cat "$here/${pair##*:}.inc"; } >"$tmp/${pair%%:*}.c"
done
python3 - "$tmp/t7_cpu.c" <<'PATCH'
from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text();old='  return cycles;\n}'
assert s.count(old)==1
s=s.replace(old,'  friends_pb3_observe(cycles);\n'+old)
p.write_text('extern void friends_pb3_observe(unsigned);\n'+s)
PATCH
{ cat "$src/native/t7_adapter.c";printf '\n';cat "$here/t7-adapter-debt.inc"; } >"$tmp/t7_adapter.c"
{ printf '#include <string.h>\n';cat "$here/sidecar-entry.c";printf '\n';cat "$root/dev-harness/friends-bff-native-pb3-sidecar.inc"; } >"$tmp/t7_sidecar.c"
flags=()
for sym in t7_lcd_rgba t7_checkpoint_buffer t7_checkpoint_eeprom_buffer friends_pb3_open friends_pb3_step friends_pb3_count friends_pb3_end friends_pb3_edges friends_pb3_done friends_pb3_state;do flags+=("-Wl,--export=$sym");done
"$zig" cc -target wasm32-wasi -mexec-model=reactor -O2 -std=c11 -DT7_VIDEO_CYCLES -DT7_STOP -Wl,-z,stack-size=1048576 -Wl,--strip-all "${flags[@]}" "$tmp/t7_sidecar.c" "$tmp"/{t7,t7_cpu,t7_eeprom,t7_sound,t7_memory,t7_adapter}.c "$c/figure_data.c" "$src"/native/{web_t7_host,web_t7}.c -I "$tmp" -I "$c" -I "$src/native" -o "$1"
sha256sum "$1"
