#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
archive="$root/normal-color/color-clock-source.tar.gz";printf '%s  %s\n' b37a61d88dc39425ac915f84d08099d4b1ed160627460f6e53176819f2098209 "$archive" | sha256sum -c
zig=${ZIG:-zig}; [[ "$("$zig" version)" == 0.15.2 && "$#" == 1 && "$1" == /* ]]
tmp=$(mktemp -d);trap 'rm -rf -- "$tmp"' EXIT
tar -xzf "$archive" -C "$tmp" ./third_party/tama/ ./native/web_tama.c ./clock-prototype/phone-core.c
cp "$root/dev-harness/ps-pierce-native-hook.inc" "$root/dev-harness/ps-pierce-spi-fixture.c" "$root/dev-harness/ps-pierce-mutable-fixture.c" "$tmp/third_party/tama/"
python - "$tmp/third_party/tama/tc_periph.c" <<'PY'
import sys
from pathlib import Path
p=Path(sys.argv[1]);s=p.read_text()
for old,new in [('TC_SRAM static void cmu_recalc(Emu *e)', '#include "ps-pierce-native-hook.inc"\n\nTC_SRAM static void cmu_recalc(Emu *e)'),('void periph_write32(Emu *e, uint32_t a, uint32_t v)\n{','void periph_write32(Emu *e, uint32_t a, uint32_t v)\n{\n    if(lab_pierce_write(e,a,v))return;'),('void periph_write8(Emu *e, uint32_t a, uint8_t v)\n{','void periph_write8(Emu *e, uint32_t a, uint8_t v)\n{\n    lab_pierce_select(e,a,v);')]:
 assert s.count(old)==1;s=s.replace(old,new,1)
p.write_text(s)
PY
core="$tmp/clock-prototype/phone-core.c";sed -i 's/^EX uint32_t color_save(/static uint32_t lab_unchecked_save(/;s/^EX int color_restore(/static int lab_unchecked_restore(/' "$core";printf '\n' >>"$core";cat "$root/dev-harness/ps-pierce-native-probe.inc" >>"$core"
flags=()
if [[ "${PIERCE_GENERATED_CPU_MUTABLE:-0}" == 1 ]]; then
 python3 "$root/dev-harness/ps-pierce-mutable-cpu-program.py" "$tmp/clock-prototype/ps-pierce-mutable-cpu-program.inc"
 cat "$root/dev-harness/ps-pierce-native-mutable-cpu.inc" >>"$core"
 flags+=(-DPIERCE_GENERATED_MUTABLE)
 for name in open attach detach tick keys advance flags save blob restore cycles pc terminal frame media_matches;do flags+=("-Wl,--export=ps_mut_cpu_$name");done
else
 for name in open attach select byte detach state save;do flags+=("-Wl,--export=color_pierce_fixture_$name");done
 if [[ "${PIERCE_GENERATED_MUTABLE:-0}" == 1 ]]; then flags+=(-DPIERCE_GENERATED_MUTABLE -Wl,--export=color_pierce_fixture_advance -Wl,--export=color_pierce_fixture_checkpoint_ptr); fi
fi
export ZIG_GLOBAL_CACHE_DIR=${ZIG_GLOBAL_CACHE_DIR:-$tmp/global} ZIG_LOCAL_CACHE_DIR="$tmp/local"
"$zig" cc -target wasm32-wasi -O3 -DRTC_MS -mexec-model=reactor -Wl,-z,stack-size=1048576 -Wl,--strip-all "${flags[@]}" "$core" -o "$1"
sha256sum "$1"
