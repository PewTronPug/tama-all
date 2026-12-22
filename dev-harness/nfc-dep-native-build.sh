#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
[[ "$#" = 2 && "$2" = /* ]] || { echo 'Provide exact pinned upstream archive and absolute output path.' >&2; exit 1; }
archive="$1";out="$2";zig=${ZIG:-zig}
[[ "$("$zig" version)" == 0.15.2 ]]
printf '%s  %s\n' 1fa5d0eb0167ce3a9908a3c89dbcebfb7ca3bb0a66936058e60c613165ce23f1 "$archive" | sha256sum -c
tmp=$(mktemp -d);trap 'rm -rf -- "$tmp"' EXIT
tar -xzf "$archive" -C "$tmp" --strip-components=1 --wildcards '*/src/*.h' '*/src/*.c'
python3 "$root/dev-harness/id-ir-interactive-link.py" "$tmp/src/link.c" "$tmp/id-ir-local-link.inc"
python3 "$root/dev-harness/nfc-dep-native-generate.py" "$tmp/src/nfcpeer.c" "$tmp/src/nfcpeer-generated.c"
export ZIG_GLOBAL_CACHE_DIR="${ZIG_GLOBAL_CACHE_DIR:-$tmp/gcache}" ZIG_LOCAL_CACHE_DIR="$tmp/lcache"
"$zig" cc -target wasm32-wasi -mexec-model=reactor -O2 -UNDEBUG -std=gnu11 -include time.h -include stdlib.h \
 -ffile-prefix-map="$tmp=." -ffile-prefix-map="$root=." -Wl,--strip-all -Wl,-z,stack-size=1048576 -Wl,--export=nfc_dep_fixture \
 -I"$tmp" -I"$tmp/src" "$root/dev-harness/nfc-dep-native-generated.c" "$tmp"/src/{cpu,device,disasm,mem,periph,pn512,lcd}.c "$tmp/src/nfcpeer-generated.c" -lm -o "$out"
sha256sum "$out"
