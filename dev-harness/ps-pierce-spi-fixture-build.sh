#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
zig=${ZIG:-zig}; [[ "$("$zig" version)" == 0.15.2 && "$#" == 1 && "$1" == /* ]]
tmp=$(mktemp -d);trap 'rm -rf -- "$tmp"' EXIT
export ZIG_GLOBAL_CACHE_DIR="${ZIG_GLOBAL_CACHE_DIR:-$tmp/global}" ZIG_LOCAL_CACHE_DIR="$tmp/local"
"$zig" cc -target wasm32-freestanding -Os -nostdlib -Wl,--no-entry -Wl,--strip-all -Wl,--export=pierce_power -Wl,--export=pierce_select -Wl,--export=pierce_clock -Wl,--export=pierce_status "$root/dev-harness/ps-pierce-spi-fixture.c" -o "$1"
sha256sum "$1"
