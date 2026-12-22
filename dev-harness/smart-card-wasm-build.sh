#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
archive="$root/smart-local/smart-rtc-engine-source.tar.gz"
expected=fbff4ebba34bc8f096e1812c2506f17e839f52eb5ad63eacc1179951e0c3eaa1
hash=$(sha256sum "$archive")
[[ ${hash%% *} == "$expected" ]] || { echo 'Unexpected Smart corresponding source archive' >&2;exit 1; }
zig=${ZIG:-zig}
[[ "$("$zig" version)" == 0.15.2 ]] || { echo 'Expected Zig 0.15.2.' >&2; exit 1; }
[[ "$#" = 1 && "$1" = /* ]] || { echo 'Provide one absolute output path.' >&2; exit 1; }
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
# Reuse the original isolated native tests; no runtime or guest exports.
python3 - "$root/dev-harness/smart-card-native.c" "$tmp/fixture.c" <<'PYGEN'
from pathlib import Path
import sys
source, target = map(Path, sys.argv[1:])
s=source.read_text()
assert s.count('int main(void){')==1
s=s.replace('int main(void){','int smart_card_lab_run(void){')
assert sum(line.lstrip().startswith('puts(') for line in s.splitlines())==1
target.write_text('\n'.join(line for line in s.splitlines() if not line.lstrip().startswith('puts('))+'\n')
PYGEN
export ZIG_LOCAL_CACHE_DIR="$tmp/local-cache"
export ZIG_GLOBAL_CACHE_DIR="${ZIG_GLOBAL_CACHE_DIR:-$tmp/global-cache}"
"$zig" cc -target wasm32-wasi -O3 -UNDEBUG "-ffile-prefix-map=$tmp=." "-ffile-prefix-map=$root=." -mexec-model=reactor \
 -Wl,--strip-all -Wl,-z,stack-size=1048576 -Wl,--export=smart_card_lab_run \
 -I"$tmp" "$tmp/fixture.c" -o "$1"
printf 'Smart RTC source SHA-256: %s\n' "$expected"
sha256sum "$1"
