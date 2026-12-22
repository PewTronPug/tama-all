#!/usr/bin/env bash
# Local software-only artifact. Do not package firmware or app radio code.
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
[[ "$#" = 2 && "$2" = /* && -d "$1" ]] || { echo 'Usage: meets-toy-ir-wasm-build.sh /path/to/Paramix-Studio /absolute/output.wasm' >&2; exit 1; }
repo="$(cd -- "$1" && pwd)"
zig=${ZIG:-zig}
[[ "$("$zig" version)" == 0.15.2 ]] || { echo 'Zig 0.15.2 required.' >&2; exit 1; }
tmp="$(mktemp -d)"
trap 'rm -rf -- "$tmp"' EXIT
git -C "$repo" --no-replace-objects show 8f7c6a61a9eedf2d5f9b7ceba197385dd153255f:t18/src/core/t18soc.c |
  sed -n '/\/\* ---------------- UART \/ IrDA/,/\/\* ---------------- clock tree/{ /clock tree/d; p; }' > "$tmp/meets-toy-ir.inc"
printf '%s  %s\n' 834ddb90164a6998791daa3824d3329d24c7dcb78e14cee1c12450440b6e472e "$tmp/meets-toy-ir.inc" | sha256sum -c
export ZIG_LOCAL_CACHE_DIR="$tmp/lcache"
export ZIG_GLOBAL_CACHE_DIR="${ZIG_GLOBAL_CACHE_DIR:-$tmp/gcache}"
if [[ "${T18_IR_INTERACTIVE:-0}" == 1 ]]; then
  flags=()
  for s in open connect advance send take offer read disconnect state cycles irq free; do
    flags+=("-Wl,--export=meets_ix_$s")
  done
  "$zig" cc -target wasm32-freestanding -Os -fno-builtin -nostdlib -Wl,--no-entry -Wl,--strip-all \
    "${flags[@]}" -I"$tmp" "$root/meets-toy-ir-interactive.c" -o "$2"
else
"$zig" cc -target wasm32-freestanding -Os -fno-builtin -nostdlib -Wl,--no-entry -Wl,--strip-all \
  -Wl,--export=meets_ir_reset -Wl,--export=meets_ir_advance -Wl,--export=meets_ir_send \
  -Wl,--export=meets_ir_receive -Wl,--export=meets_ir_irq -I"$tmp" "$root/meets-toy-ir-wasm.c" -o "$2"
fi
sha256sum "$2"
