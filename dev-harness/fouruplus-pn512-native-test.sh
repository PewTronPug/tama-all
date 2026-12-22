#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
archive="$root/normal-color/fouruplus-clock-source-v2.tar.gz"
expected=282158a3a879913d8dd0f833f6e26bd5c0af30f5316c3daf83446716e3f6ca51
hash=$(sha256sum "$archive");[[ ${hash%% *} == "$expected" ]] || { echo 'Unexpected 4U+ source archive' >&2;exit 1; }
tmp=$(mktemp -d);trap 'rm -rf -- "$tmp"' EXIT
tar -xzf "$archive" -C "$tmp" ./third_party/tama/
python3 - "$tmp/third_party/tama/tc_periph.c" "$root/dev-harness/pn512-register-lab.inc" <<'PY'
from pathlib import Path
import sys,hashlib
src,sub=map(Path,sys.argv[1:]);original=src.read_bytes()
assert hashlib.sha256(original).hexdigest()=='df7d219a2f507f605b41783d9d4e508244d98f3312d8a98b835a1bed87deadaf'
s=original.decode();start=s.index('static struct { uint8_t reg[0x40], q[16]');end=s.index('#ifdef TC_IRLINK',start)
assert 'static void pn_host_byte' in s[start:end] and 'static void pn_tick' in s[start:end]
# Independent source build; only chip-level experimental register semantics
# are shared. No 4U state/fixtures, checkpoint layout, adapter or content list.
src.write_text(s[:start]+sub.read_text()+'\n'+s[end:])
PY
"${CC:-gcc}" -std=c11 -O1 -g -DTC_HOST -DRTC_MS -Wno-attributes -fsanitize=undefined -fno-sanitize-recover=all \
 -I"$tmp/third_party/tama" "$root/dev-harness/fouruplus-pn512-native.c" -lm -o "$tmp/lab"
printf '4U+ corresponding source SHA-256: %s\n' "$expected"
"$tmp/lab"
