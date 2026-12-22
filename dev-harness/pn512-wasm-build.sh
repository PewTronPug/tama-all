#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
src="$root/fouru-source/third_party/tama"
expected=501e25f1834600c4cd5393197816eda237dcd4bc530bb5f87747fa3fddc7d1ce
hash=$(sha256sum "$src/tc_periph.c")
[[ ${hash%% *} == "$expected" ]] || { echo 'Unexpected upstream PN512 stub boundary hash' >&2; exit 1; }
zig=${ZIG:-zig}
[[ "$("$zig" version)" == 0.15.2 ]] || { echo 'Expected Zig 0.15.2.' >&2; exit 1; }
[[ "$#" = 1 && "$1" = /* ]] || { echo 'Provide one absolute output path.' >&2; exit 1; }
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
# Reuse the exact C assertions; turn native main into a reactor function.
python3 - "$root/dev-harness/pn512-register-lab.c" "$tmp/fixture.c" <<'PYGEN'
from pathlib import Path
import sys
source, target = map(Path, sys.argv[1:])
s = source.read_text()
s = s.replace('int main(void){', 'int pn512_lab_run(void){', 1)
start = s.index(' puts("SYNTHETIC TEST ONLY:')
assert s[start:].rstrip().endswith('}')
target.write_text(s[:start] + ' return 0;\n}\n')
PYGEN
export ZIG_LOCAL_CACHE_DIR="$tmp/local-cache"
export ZIG_GLOBAL_CACHE_DIR="${ZIG_GLOBAL_CACHE_DIR:-$tmp/global-cache}"
"$zig" cc -target wasm32-wasi -O3 -UNDEBUG "-ffile-prefix-map=$tmp=." "-ffile-prefix-map=$root=." -DTC_HOST -DRTC_MS -mexec-model=reactor \
 -Wl,--strip-all -Wl,-z,stack-size=1048576 -Wl,--export=pn512_lab_run \
 -I"$tmp" "$tmp/fixture.c" -lm -o "$1"
printf 'Archived PN512 stub SHA-256: %s\n' "$expected"
sha256sum "$1"
