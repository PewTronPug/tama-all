#!/usr/bin/env bash
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
# Corresponding GPL-3.0 source archive: git archive of exact upstream
# commit 051a652308737c4a21d20c64f2577df758bd77bb (pc_core, LICENSE, NOTICE).
: "${ZIG:?set exact Zig 0.15.2 executable}"
test "$("$ZIG" version)" = 0.15.2
mode=${1:-stock}
out=${2:?output wasm path}
src=firmware/pix/pc_core
archive="$root/dev-harness/vendor/tamacube-pix-pc-core-051a652.tar.gz"
printf '%s  %s\n' 81167f72f2e5af99c4567e89be21f37b8f2fc8e2370784cac15a7bcc7ff60a87 "$archive" | sha256sum -c
stage=$(mktemp -d); trap 'rm -rf "$stage"' EXIT
tar -xzf "$archive" -C "$stage"
d="$stage/$src"
# Disable all source-level native/idle/host-QR shortcuts, including after
# hardware power-up. Never replace the game's own optical decoding.
python - "$d/pix_machine.c" <<'PY'
import sys
p=sys.argv[1];s=open(p).read()
for old,new in [
 ('    if (M.idle_skips)\n        for (unsigned i = 0; i < r->npoints; i++) arm_idle_add(r->points[i]);','    (void)r;'),
 ('    if (M.natives) r->natives();',''),
 ("    if (qr_host) arm_natives_qr(r->id == PIX_ROM_ID_V3);", '    (void)qr_host;'),
 ('    arm_idle_at(rom_info() ? rom_info()->idle_loop : IDLE_LOOP);','    arm_idle_at(0xffffffffu);'),
 ('    M.idle_skips = 1;','    M.idle_skips = 0;'),
 ('    M.natives = 1;','    M.natives = 0;'),
]:
 if s.count(old)!=1: raise SystemExit('unexpected source '+old)
 s=s.replace(old,new)
open(p,'w').write(s)
PY
# Observe only native CAP bus register address/direction and completion time.
# Never collect values, CPU register contents, pixels, RAM or arbitrary ports.
python - "$d/pix_hw.c" <<'PY_TRACE'
import sys
p=sys.argv[1];s=open(p).read()
for old,new in [
 ('#define CAP 0x40025000u','#define CAP 0x40025000u\nextern void tama_party_cap_trace(uint32_t address, uint32_t kind, uint64_t cycle);'),
 ('static void cap_wr(uint32_t a, uint32_t v) {','static void cap_wr(uint32_t a, uint32_t v) {\n    tama_party_cap_trace(a, 2, arm_cycles());'),
 ('static uint32_t dev_rd(int d, int n, uint32_t a) {\n    switch (d) {','static uint32_t dev_rd(int d, int n, uint32_t a) {\n    switch (d) {\n    case D_CAPTURE: tama_party_cap_trace(a, 1, arm_cycles()); return io_get(a);'),
 ('        c->frames++; c->line = 0; c->has_started = 0;','        c->frames++; c->line = 0; c->has_started = 0;\n        tama_party_cap_trace(CAP + 0x118, 3, arm_cycles());'),
]:
 if s.count(old)!=1: raise SystemExit('unexpected CAP source '+old)
 s=s.replace(old,new)
open(p,'w').write(s)
PY_TRACE
extra=()
if [ "$mode" = generated ]; then extra+=(-DPARTY_GENERATED_DIAGNOSTIC -UNDEBUG); elif [ "$mode" = cpu-generated ]; then extra+=(-DPARTY_GENERATED_DIAGNOSTIC -DPARTY_CPU_COPY_DIAGNOSTIC -UNDEBUG); elif [ "$mode" = qr-generated ]; then extra+=(-DPARTY_GENERATED_DIAGNOSTIC -DPARTY_CPU_COPY_DIAGNOSTIC -DPARTY_QR_COPY_DIAGNOSTIC -UNDEBUG); elif [ "$mode" != stock ]; then exit 2; fi
"$ZIG" cc -target wasm32-wasi -O2 -std=c11 -fvisibility=hidden -ffunction-sections -fdata-sections \
  -I "$d" "${extra[@]}" "$root/dev-harness/pix-party-tamacube-candidate.c" \
  "$d"/pix_cpu.c "$d"/pix_machine.c "$d"/pix_hw.c "$d"/pix_ppu.c "$d"/pix_audio.c "$d"/pix_state.c \
  -mexec-model=reactor -Wl,--export-dynamic -Wl,--gc-sections -Wl,--strip-all -Wl,-z,stack-size=1048576 -o "$out"
