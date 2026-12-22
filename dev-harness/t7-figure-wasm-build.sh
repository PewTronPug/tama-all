#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
archive="$root/pkg/pocketpet-v53-corresponding-source.tar.gz"
gate="$root/t7-local/source/t7-spi-gate.inc"
expected=c917a5f6b0e83d189974dbe25f7e5f1059cd9a37f11d7768fe2c160752c25f4b
gate_expected=c0e2ae800055fc68201aaf502dca525b61531a5e5aa7aafa93e6a1661d04933f
hash=$(sha256sum "$archive")
gate_hash=$(sha256sum "$gate")
[[ ${hash%% *} == "$expected" && ${gate_hash%% *} == "$gate_expected" ]] ||
  { echo 'Unexpected T7 source SHA-256' >&2; exit 1; }
zig=${ZIG:-zig}
[[ "$("$zig" version)" == 0.15.2 ]] || { echo 'Expected Zig 0.15.2.' >&2; exit 1; }
[[ "$#" == 1 && "$1" = /* ]] || { echo 'Provide one absolute output path.' >&2; exit 1; }
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
tar -xzf "$archive" -C "$tmp" runtime-src/native runtime-src/third_party/t7
src="$tmp/runtime-src"; c="$src/third_party/t7"
{ cat "$c/t7_memory.c"; printf '\n'; cat "$gate"; } > "$tmp/t7_memory.c"
export ZIG_LOCAL_CACHE_DIR="$tmp/local-cache"
export ZIG_GLOBAL_CACHE_DIR="${ZIG_GLOBAL_CACHE_DIR:-$tmp/global-cache}"
"$zig" cc -target wasm32-wasi -O3 -UNDEBUG "-ffile-prefix-map=$tmp=." "-ffile-prefix-map=$root=." -DT7_VIDEO_CYCLES -DT7_STOP -mexec-model=reactor \
 -Wl,--strip-all -Wl,-z,stack-size=1048576 -Wl,--export=t7_figure_lab_run \
 -I"$c" -I"$src/native" "$root/dev-harness/t7-figure-wasm-fixture.c" "$tmp/t7_memory.c" \
 "$c"/{t7,t7_cpu,t7_eeprom,t7_sound,figure_data}.c "$src"/native/{t7_adapter,web_t7,web_t7_host}.c -lm -o "$1"
printf 'T7 archive SHA-256: %s\nSPI gate SHA-256: %s\n' "$expected" "$gate_expected"
sha256sum "$1"
