#!/usr/bin/env bash
# Isolated generated ARM7-only app-radio SPI build. No stock firmware, app radio, or public deployment.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
archive="$here/../pkg/pocketpet-v53-corresponding-source.tar.gz"
[[ "$#" == 1 && "$1" == /* && ! -e "$1" ]] || { echo 'Supply unused absolute output path' >&2; exit 1; }
printf '%s  %s\n' c917a5f6b0e83d189974dbe25f7e5f1059cd9a37f11d7768fe2c160752c25f4b "$archive" | sha256sum -c
zig=${ZIG:-zig}
[[ "$("$zig" version)" == 0.15.2 ]] || { echo 'Zig 0.15.2 required' >&2; exit 1; }
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
tar -xzf "$archive" -C "$tmp" --wildcards 'runtime-src/third_party/t18/*'
src="$tmp/runtime-src/third_party/t18"
export ZIG_LOCAL_CACHE_DIR="$tmp/lcache" ZIG_GLOBAL_CACHE_DIR="${ZIG_GLOBAL_CACHE_DIR:-$tmp/gcache}"
"$zig" cc -target wasm32-wasi -mexec-model=reactor -O2 -DT18_HOLE_IX -DT18_LINK -DT18_RADIO -I"$src" -Wl,--export=meets_cpu_radio_prove -Wl,--export=meets_cpu_radio_result -Wl,--strip-all "$here/meets-generated-cpu-radio.c" "$src/t18cpu.c" -o "$1"
sha256sum "$1"
