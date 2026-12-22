#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
[[ "$#" = 2 && "$2" = /* ]] || { echo 'Usage: build pinned source archive /absolute/output.wasm' >&2; exit 1; }
archive="$1";out="$2";zig=${ZIG:-zig}
[[ "$("$zig" version)" == 0.15.2 ]] || exit 1
printf '%s  %s\n' 1fa5d0eb0167ce3a9908a3c89dbcebfb7ca3bb0a66936058e60c613165ce23f1 "$archive" | sha256sum -c
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
tar -xzf "$archive" -C "$tmp" --strip-components=1 --wildcards '*/src/*.h' '*/src/*.c'
python3 "$root/id-ir-interactive-link.py" "$tmp/src/link.c" "$tmp/id-ir-local-link.inc"
export ZIG_LOCAL_CACHE_DIR="$tmp/lcache"
export ZIG_GLOBAL_CACHE_DIR="${ZIG_GLOBAL_CACHE_DIR:-$tmp/gcache}"
flags=()
for field in open connect write take offer read advance cycles state disconnect free; do flags+=("-Wl,--export=plus_ix_${field}");done
"$zig" cc -target wasm32-wasi -mexec-model=reactor -O2 -std=gnu11 -include time.h -include stdlib.h -Wl,--strip-all -Wl,-z,stack-size=1048576 "${flags[@]}" -I"$tmp" -I"$tmp/src" "$root/plus-ir-interactive.c" "$tmp"/src/{cpu,device,disasm,mem,periph,pn512,nfcpeer,lcd}.c -lm -o "$out"
sha256sum "$out"
