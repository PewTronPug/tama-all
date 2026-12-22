#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
[[ "$#" = 2 && "$2" = /* ]] || exit 1
archive="$1";out="$2";zig=${ZIG:-zig}
[[ "$("$zig" version)" == 0.15.2 ]] || exit 1
printf '%s  %s\n' 1fa5d0eb0167ce3a9908a3c89dbcebfb7ca3bb0a66936058e60c613165ce23f1 "$archive" | sha256sum -c
tmp=$(mktemp -d);trap 'rm -rf -- "$tmp"' EXIT
tar -xzf "$archive" -C "$tmp" --strip-components=1 --wildcards '*/src/*.h' '*/src/*.c'
python3 "$root/dev-harness/id-ir-interactive-link.py" "$tmp/src/link.c" "$tmp/id-ir-local-link.inc"
python3 - "$tmp/src/periph.c" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text();needle='if (a == IR_RXDATA) {\n        uint8_t v = e->ioram[a - e->dev.io_base];'
assert s.count(needle)==1
s=s.replace(needle,'if (a == IR_RXDATA) {\n        extern void id_stock_observed_rx_read(Emu *e);\n        id_stock_observed_rx_read(e);\n        uint8_t v = e->ioram[a - e->dev.io_base];')
p.write_text(s)
PY
export ZIG_LOCAL_CACHE_DIR="$tmp/lcache" ZIG_GLOBAL_CACHE_DIR="${ZIG_GLOBAL_CACHE_DIR:-$tmp/gcache}"
flags=()
for field in rom open tick keys cycles frame state consumed offered drained waiting attach offer take finish state_size state_bytes capture restore;do flags+=("-Wl,--export=id_stock_${field}");done
if [[ "${ID_STOCK_GENERATED_TEST:-0}" == 1 ]];then flags+=(-DID_STOCK_GENERATED_TEST -UNDEBUG "-ffile-prefix-map=$tmp=." "-ffile-prefix-map=$root=." -Wl,--export=id_stock_probe);fi
"$zig" cc -target wasm32-wasi -mexec-model=reactor -O2 -std=gnu11 -include time.h -include stdlib.h -Wl,--strip-all -Wl,-z,stack-size=1048576 "${flags[@]}" -I"$tmp" -I"$tmp/src" "$root/dev-harness/id-stock-native.c" "$tmp"/src/{cpu,device,disasm,mem,periph,pn512,nfcpeer,lcd}.c -lm -o "$out"
sha256sum "$out"
