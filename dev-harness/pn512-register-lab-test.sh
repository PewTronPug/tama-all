#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
src="$root/fouru-source/third_party/tama"
expected=501e25f1834600c4cd5393197816eda237dcd4bc530bb5f87747fa3fddc7d1ce
hash=$(sha256sum "$src/tc_periph.c")
[[ ${hash%% *} == "$expected" ]] || { echo 'Unexpected upstream PN512 stub boundary hash' >&2; exit 1; }
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
cp "$src"/* "$tmp"
python3 - "$tmp/tc_periph.c" "$root/dev-harness/pn512-register-lab.inc" <<'PY'
from pathlib import Path
import sys
src,sub=map(Path,sys.argv[1:])
s=src.read_text()
start=s.index('static struct { uint8_t reg[0x40], q[16]')
end=s.index('#ifdef TC_IRLINK',start)
assert 'static void pn_host_byte' in s[start:end] and 'static void pn_tick' in s[start:end]
src.write_text(s[:start]+sub.read_text()+'\n'+s[end:])
PY
"${CC:-gcc}" -std=c11 -O1 -g -DTC_HOST -DRTC_MS -Wno-attributes \
 -fsanitize=undefined -fno-sanitize-recover=all -I"$tmp" "$root/dev-harness/pn512-register-lab.c" -lm -o "$tmp/pn512-lab"
printf 'PN512 archived boundary SHA-256: %s\n' "$expected"
"$tmp/pn512-lab"
