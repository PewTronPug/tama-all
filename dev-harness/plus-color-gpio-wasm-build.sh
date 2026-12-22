#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
archive="$root/normal-color/color-clock-source.tar.gz"
printf '%s  %s\n' b37a61d88dc39425ac915f84d08099d4b1ed160627460f6e53176819f2098209 "$archive" | sha256sum -c
zig=${ZIG:-zig}
[[ "$("$zig" version)" == 0.15.2 ]] || { echo 'Expected Zig 0.15.2.' >&2; exit 1; }
[[ "$#" = 1 && "$1" = /* ]] || { echo 'Provide one absolute output path.' >&2; exit 1; }
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
tar -xf "$archive" -C "$tmp" ./third_party/tama/
source="$tmp/third_party/tama/tc_periph.c"
printf '%s  %s\n' 1c8853407160c774817eb8be9c0154a9aba28afcfbc75749db9c839ed75b953c "$source" | sha256sum -c
python3 - "$source" "$root/dev-harness/plus-color-gpio-lab.inc" <<'PY'
from pathlib import Path
import sys
src, inc = map(Path,sys.argv[1:])
s = src.read_text()
fn = 'uint8_t periph_read8(Emu *e, uint32_t a)\n'
branch = 'if (e->dev.ir_gpio) v |= (uint8_t)(1u << e->dev.ir_gpio_rx_bit);'
assert s.count(fn) == s.count(branch) == 1
s = s.replace(fn,inc.read_text()+'\n'+fn)
s = s.replace(branch,'if (e->dev.ir_gpio && plus_gpio_lab_sample_high(e)) v |= (uint8_t)(1u << e->dev.ir_gpio_rx_bit);')
src.write_text(s)
PY
python3 - "$root/dev-harness/plus-color-gpio-lab.c" "$tmp/fixture.c" <<'PYGEN'
from pathlib import Path
import sys
source,target=map(Path,sys.argv[1:])
s=source.read_text()
assert s.count('int main(void){')==1
s=s.replace('int main(void){','int plus_gpio_lab_run(void){')
assert sum(l.lstrip().startswith('puts(') for l in s.splitlines())==1
target.write_text('\n'.join(l for l in s.splitlines() if not l.lstrip().startswith('puts('))+'\n')
PYGEN
export ZIG_LOCAL_CACHE_DIR="$tmp/local-cache"
export ZIG_GLOBAL_CACHE_DIR="${ZIG_GLOBAL_CACHE_DIR:-$tmp/global-cache}"
"$zig" cc -target wasm32-wasi -O3 -UNDEBUG "-ffile-prefix-map=$tmp=." "-ffile-prefix-map=$root=." -DTC_HOST -DRTC_MS -mexec-model=reactor \
 -Wl,--strip-all -Wl,-z,stack-size=1048576 -Wl,--export=plus_gpio_lab_run \
 -I"$tmp/third_party/tama" "$tmp/fixture.c" -lm -o "$1"
sha256sum "$1"
