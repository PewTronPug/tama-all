#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
archive="$root/smart-local/smart-rtc-engine-source.tar.gz"
expected=fbff4ebba34bc8f096e1812c2506f17e839f52eb5ad63eacc1179951e0c3eaa1
hash=$(sha256sum "$archive")
[[ ${hash%% *} == "$expected" ]] || { echo 'Unexpected Smart corresponding source archive' >&2;exit 1; }
tmp=$(mktemp -d);trap 'rm -rf -- "$tmp"' EXIT
tar -xzf "$archive" -C "$tmp" structural-0533/smart_pc.c structural-0533/smart_lib.c
python3 - "$tmp" <<'PY'
from pathlib import Path
import sys,hashlib
p=Path(sys.argv[1]);pc=(p/'structural-0533/smart_pc.c').read_bytes();lib=(p/'structural-0533/smart_lib.c').read_bytes()
assert hashlib.sha256(pc).hexdigest()=='d3ffdba96068ffa38cb3914c77690d63cbab1bec81ca304485fce2dff64ff69a'
assert hashlib.sha256(lib).hexdigest()=='d945d1234ce37c5f4993ab55f49e7e499566d67d2a4843facb293c56f82b1875'
pc=pc.decode();lib=lib.decode()
a=pc.index('typedef struct { uint8_t *(*page)(uint32_t n);')
b=pc.index('static UNSP_HOT uint16_t io_read',a)
c=lib.index('EXPORT void sm_card_insert(');d=lib.index('EXPORT int sm_halted',c)
# Extract original isolated SPI card peripheral functions verbatim; do not
# include firmware header/check rules or proprietary game-specific routines.
(p/'card-native.inc').write_text(pc[a:b]+lib[c:d])
PY
"${CC:-gcc}" -std=c11 -O1 -g -fsanitize=undefined -fno-sanitize-recover=all -I"$tmp" "$root/dev-harness/smart-card-native.c" -o "$tmp/smart-card"
printf 'Smart RTC source SHA-256: %s\n' "$expected"
"$tmp/smart-card"
