#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
archive=${1:?Select the exact upstream source-only commit archive}
printf '%s  %s\n' 1fa5d0eb0167ce3a9908a3c89dbcebfb7ca3bb0a66936058e60c613165ce23f1 "$archive"|sha256sum -c
tmp=$(mktemp -d);trap 'rm -rf -- "$tmp"' EXIT
tar xzf "$archive" -C "$tmp" --strip-components=1 --wildcards '*/src/*.h' '*/src/*.c'
"${CC:-gcc}" -std=gnu11 -include time.h -include stdlib.h -O1 -g -fsanitize=undefined -fno-sanitize-recover=all \
  -I"$tmp/src" "$root/dev-harness/id-upstream-ir-native.c" "$tmp"/src/{cpu,device,disasm,mem,periph,pn512,nfcpeer,link,lcd}.c -lm -o "$tmp/lab"
"$tmp/lab"
