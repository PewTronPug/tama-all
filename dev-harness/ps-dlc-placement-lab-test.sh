#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
upstream="${1:?Supply a local checkout of https://github.com/maragotchi/tamaemu}"
commit=7a068d0dc8a19cb72b5d3b62e1a20dc7e0bf6ce9
[[ $(git -C "$upstream" rev-parse "$commit^{commit}") == "$commit" ]]
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
for path in LICENSE tools/dlc.h tools/dlc.c; do
 git -C "$upstream" show "$commit:$path" >"$tmp/${path##*/}"
done
"${CC:-gcc}" -std=c11 -O1 -g -fsanitize=undefined -fno-sanitize-recover=all -I"$tmp" \
 "$root/dev-harness/ps-dlc-placement-lab.c" "$tmp/dlc.c" -o "$tmp/lab"
"$tmp/lab" "$tmp/generated.bin"
