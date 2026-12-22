#!/usr/bin/env bash
# Generated test only: source probes, firmware, and checkpoint bytes are not distributed.
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
root="$PWD"
zig=${ZIG:-zig}
[[ "$("$zig" version)" == 0.15.2 ]] || { echo 'Expected Zig 0.15.2.' >&2; exit 1; }
test "$(git ls-files -z fouru-source | xargs -0 sha256sum | sha256sum | cut -d' ' -f1)" = 8d4aadaa4f19ae8f0e32aea455a1238236378fbaace838a8a6ec180cbbaadb49
printf '%s\n' '282158a3a879913d8dd0f833f6e26bd5c0af30f5316c3daf83446716e3f6ca51  normal-color/fouruplus-clock-source-v2.tar.gz' | sha256sum -c
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
mkdir "$tmp/fouru-source" "$tmp/plus"
git ls-files -z fouru-source | xargs -0 cp --parents -t "$tmp"
tar -xf normal-color/fouruplus-clock-source-v2.tar.gz -C "$tmp/plus"
cat >>"$tmp/fouru-source/stock_wasm_v2.c" <<'C'
EX void fixture_prepare(void){m->sp=m->dev.a0ram_base+0x100;itc_scan(m);periph_rtc_set(m,1700000000u);}
C
cat >>"$tmp/plus/clock-prototype/phone-core.c" <<'C'
EX void fixture_prepare(void){periph_rtc_set(m,1700000000u);}
C
sed -i 's/fouru_clock fouru_cycles)/fouru_clock fouru_cycles fixture_prepare)/' "$tmp/fouru-source/build.sh"
sed -i 's/color_clock color_sound;/color_clock color_sound fixture_prepare;/' "$tmp/plus/clock-prototype/build-phone.sh"
export ZIG="$zig" ZIG_LOCAL_CACHE_DIR="$tmp/cache"
export ZIG_GLOBAL_CACHE_DIR="${ZIG_GLOBAL_CACHE_DIR:-$tmp/global-cache}"
bash "$tmp/fouru-source/build.sh" "$tmp/fouru.wasm"
bash "$tmp/plus/clock-prototype/build-phone.sh" "$tmp/plus.wasm"
cd "$root"
node dev-harness/nfc-export-native-test.mjs "$tmp"
if [[ -n "${CHROMIUM_RUN:-}${WEBKIT_RUN:-}" ]]; then
 python3 dev-harness/nfc-export-native-browser.py "$tmp/fouru.wasm" "$tmp/plus.wasm"
fi
