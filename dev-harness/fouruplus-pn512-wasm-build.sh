#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
archive="$root/normal-color/fouruplus-clock-source-v2.tar.gz"
expected=282158a3a879913d8dd0f833f6e26bd5c0af30f5316c3daf83446716e3f6ca51
hash=$(sha256sum "$archive");[[ ${hash%% *} == "$expected" ]] || { echo 'Unexpected 4U+ source archive' >&2;exit 1; }
zig=${ZIG:-zig}
[[ "$("$zig" version)" == 0.15.2 ]] || { echo 'Expected Zig 0.15.2.' >&2; exit 1; }
[[ "$#" = 1 && "$1" = /* ]] || { echo 'Provide one absolute output path.' >&2; exit 1; }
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
python3 - "$root/dev-harness/fouruplus-pn512-native.c" "$tmp/fixture.c" <<'PYGEN'
from pathlib import Path
import sys
source,target=map(Path,sys.argv[1:])
s=source.read_text()
assert s.count('int main(void){')==1
s=s.replace('int main(void){','int fouruplus_pn512_lab_run(void){')
assert sum(l.lstrip().startswith('puts(') for l in s.splitlines())==1
target.write_text('\n'.join(l for l in s.splitlines() if not l.lstrip().startswith('puts('))+'\n')
PYGEN
export ZIG_LOCAL_CACHE_DIR="$tmp/local-cache"
export ZIG_GLOBAL_CACHE_DIR="${ZIG_GLOBAL_CACHE_DIR:-$tmp/global-cache}"
"$zig" cc -target wasm32-wasi -O3 -UNDEBUG "-ffile-prefix-map=$tmp=." "-ffile-prefix-map=$root=." -DTC_HOST -DRTC_MS -mexec-model=reactor \
 -Wl,--strip-all -Wl,-z,stack-size=1048576 -Wl,--export=fouruplus_pn512_lab_run \
 -I"$tmp/third_party/tama" "$tmp/fixture.c" -lm -o "$1"
sha256sum "$1"
