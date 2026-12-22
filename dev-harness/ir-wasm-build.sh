#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
archive="$root/normal-color/color-clock-source.tar.gz"
expected=b37a61d88dc39425ac915f84d08099d4b1ed160627460f6e53176819f2098209
hash=$(sha256sum "$archive")
[[ ${hash%% *} == "$expected" ]] || { echo 'Unexpected Color source archive SHA-256' >&2; exit 1; }
zig=${ZIG:-zig}
[[ "$("$zig" version)" == 0.15.2 ]] || { echo 'Expected Zig 0.15.2 (matching Color build).' >&2; exit 1; }
test "$#" = 1 || { echo 'Usage: bash dev-harness/ir-wasm-build.sh /absolute/output.wasm' >&2; exit 1; }
[[ "$1" = /* ]] || { echo 'Output path must be absolute.' >&2; exit 1; }
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
tar -xzf "$archive" -C "$tmp" ./third_party/tama/
export ZIG_LOCAL_CACHE_DIR="$tmp/local-cache"
export ZIG_GLOBAL_CACHE_DIR="${ZIG_GLOBAL_CACHE_DIR:-$tmp/global-cache}"
# Keep executable assertions enabled (no -DNDEBUG). No renderer/runtime export.
"$zig" cc -target wasm32-wasi -O3 -UNDEBUG "-ffile-prefix-map=$tmp=." "-ffile-prefix-map=$root=." -DTC_HOST -DTC_IRLINK -DRTC_MS -mexec-model=reactor \
  -Wl,--strip-all -Wl,-z,stack-size=1048576 -Wl,--export=ir_lab_run \
  -I"$tmp/third_party/tama" "$root/dev-harness/ir-wasm-fixture.c" -lm -o "$1"
printf 'Source SHA-256: %s\n' "$expected"
sha256sum "$1"
