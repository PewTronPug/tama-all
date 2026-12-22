#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
archive="$root/normal-color/color-clock-source.tar.gz"
expected=b37a61d88dc39425ac915f84d08099d4b1ed160627460f6e53176819f2098209
hash=$(sha256sum "$archive")
[[ ${hash%% *} == "$expected" ]] || { echo 'Unexpected Color source archive SHA-256' >&2; exit 1; }
zig=${ZIG:-zig}
[[ "$("$zig" version)" == 0.15.2 ]] || { echo 'Zig 0.15.2 required' >&2; exit 1; }
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
tar -xzf "$archive" -C "$tmp"
export ZIG_LOCAL_CACHE_DIR="$tmp/local"
export ZIG_GLOBAL_CACHE_DIR="${ZIG_GLOBAL_CACHE_DIR:-$tmp/global}"
# Export a test-only clock setter on fresh generated fixtures. This build is
# never shipped and cannot read/write the browser's production database.
printf '\nEX void fixture_rtc(void){periph_rtc_set(m,1700000000u);}\n' >> "$tmp/clock-prototype/phone-core.c"
cd "$tmp/clock-prototype"
flags=()
for name in color_rom color_digest color_blob color_open color_save fixture_rtc; do flags+=("-Wl,--export=$name"); done
"$zig" cc -target wasm32-wasi -O3 -DRTC_MS -mexec-model=reactor -Wl,-z,stack-size=1048576 "${flags[@]}" phone-core.c -o "$tmp/probe.wasm"
cd "$root"
node dev-harness/color-export-native-test.mjs "$tmp/probe.wasm"
if [[ -n "${CHROMIUM_RUN:-}" || -n "${WEBKIT_RUN:-}" ]]; then
  python dev-harness/color-export-native-browser.py "$tmp/probe.wasm"
fi
