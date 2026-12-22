#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
archive="$root/normal-color/color-clock-source.tar.gz"
printf '%s  %s\n' b37a61d88dc39425ac915f84d08099d4b1ed160627460f6e53176819f2098209 "$archive" | sha256sum -c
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
"${CC:-gcc}" -std=c11 -O1 -g -DTC_HOST -DRTC_MS -fsanitize=undefined -fno-sanitize-recover=all \
 -I"$tmp/third_party/tama" "$root/dev-harness/plus-color-gpio-lab.c" -lm -o "$tmp/lab"
"$tmp/lab"
