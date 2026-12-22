#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
archive="$root/smart-local/smart-rtc-engine-source.tar.gz"
printf '%s  %s\n' fbff4ebba34bc8f096e1812c2506f17e839f52eb5ad63eacc1179951e0c3eaa1 "$archive" | sha256sum -c
zig=${ZIG:-zig}
[[ "$("$zig" version)" == 0.15.2 && "$#" == 1 && "$1" == /* ]]
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
tar -xzf "$archive" -C "$tmp" structural-0533/ speed-trial-2057/engine-source/
core="$tmp/structural-0533/web-engine.c"
if [[ "${SMART_GENERATED_TEST:-0}" == 4 || "${SMART_GENERATED_TEST:-0}" == 5 || "${SMART_GENERATED_TEST:-0}" == 6 || "${SMART_GENERATED_TEST:-0}" == 7 || "${SMART_GENERATED_TEST:-0}" == 8 || "${SMART_GENERATED_TEST:-0}" == 10 ]]; then
 python - "$tmp/structural-0533/smart_pc.c" "${SMART_GENERATED_TEST:-0}" <<'PY_CARD'
from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text()
newline=chr(10)
old="static __attribute__((noinline)) void card_tx(uint8_t b)"+newline+"{"
assert s.count(old)==1
if sys.argv[2]=='4':
 s=s.replace(old,"static int lab_card_readonly_fault;"+newline+old+newline+"    if (lab_card_readonly_fault) return;"+newline+"    if (cd->page && cd->n == 0 && b != 0x03 && b != 0x13 && b != 0x05 && b != 0x9f) { lab_card_readonly_fault = 1; return; }")
else:
 s=s.replace(old,"static int lab_card_readonly_fault; static uint8_t lab_card_fault_opcode;"+newline+old+newline+"    if (lab_card_readonly_fault) return;"+newline+"    if (cd->page && cd->cnt >= 16) {lab_card_readonly_fault=2; return; }"+newline+"    if (cd->page && cd->n == 0 && b != 0x03 && b != 0x13 && b != 0x05 && b != 0x9f) { lab_card_readonly_fault = 1; lab_card_fault_opcode=b; return; }")
p.write_text(s)
PY_CARD
fi
printf '\n' >>"$core"
if [[ "${SMART_GENERATED_TEST:-0}" == 5 || "${SMART_GENERATED_TEST:-0}" == 6 || "${SMART_GENERATED_TEST:-0}" == 7 || "${SMART_GENERATED_TEST:-0}" == 8 ]];then
 cat "$root/dev-harness/smart-stock-readonly-sidecar.inc" >>"$core"
else
 cat "$root/dev-harness/smart-card-browser-sidecar.inc" >>"$core"
fi
if [[ "${SMART_GENERATED_TEST:-0}" == 7 || "${SMART_GENERATED_TEST:-0}" == 8 ]]; then
 cat "$root/dev-harness/smart-stock-readonly-restore.inc" >>"$core"
fi
if [[ "${SMART_GENERATED_TEST:-0}" == 4 ]]; then
 python - "$core" <<'PY_CARD'
from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text()
old="return ready&&cd&&!CARD_SEL()&&!cd->cnt&&!cd->n&&!cd->wel&&!nor_prog_on&&!nor_wel;"
assert s.count(old)==1
p.write_text(s.replace(old,"return !lab_card_readonly_fault&&ready&&cd&&!CARD_SEL()&&!cd->cnt&&!cd->n&&!cd->wel&&!nor_prog_on&&!nor_wel;"))
PY_CARD
fi
flags=()
if [[ "${SMART_GENERATED_TEST:-0}" != 0 ]]; then flags+=(-UNDEBUG "-ffile-prefix-map=$tmp=." "-ffile-prefix-map=$root=.");fi
if [[ "${SMART_GENERATED_TEST:-0}" == 1 ]]; then
 printf '\n' >>"$core"
 cat "$root/dev-harness/smart-card-browser-probe.inc" >>"$core"
 flags+=(-Wl,--export=web_fixture_card_generated_test)
fi
if [[ "${SMART_GENERATED_TEST:-0}" == 2 ]]; then
 printf '\n' >>"$core"
 cat "$root/dev-harness/smart-card-lifecycle-probe.inc" >>"$core"
 flags+=(-Wl,--export=web_fixture_card_lifecycle_quiet -Wl,--export=web_fixture_card_lifecycle_test)
fi
if [[ "${SMART_GENERATED_TEST:-0}" == 3 ]]; then
 printf '\n' >>"$core"
 cat "$root/dev-harness/smart-card-program-isolation.inc" >>"$core"
 flags+=(-Wl,--export=web_fixture_card_program_isolation)
fi
if [[ "${SMART_GENERATED_TEST:-0}" == 4 ]]; then
 printf '\n' >>"$core"
 cat "$root/dev-harness/smart-card-readonly-probe.inc" >>"$core"
 flags+=(-Wl,--export=web_fixture_card_readonly_generated)
elif [[ "${SMART_GENERATED_TEST:-0}" == 6 ]];then
 cat "$root/dev-harness/smart-stock-readonly-probe.inc" >>"$core"
 flags+=(-Wl,--export=web_stock_readonly_probe)
elif [[ "${SMART_GENERATED_TEST:-0}" == 8 ]];then
 cat "$root/dev-harness/smart-stock-readonly-restore-probe.inc" >>"$core"
 for name in web_stock_restore_probe_prepare web_stock_restore_probe_open web_stock_restore_probe_mount_refused web_rtc_slot web_stock_card_rtc_snapshot web_stock_card_nor_snapshot web_stock_card_restore_once web_stock_card_discard sm_cycles; do flags+=("-Wl,--export=$name");done
elif [[ "${SMART_GENERATED_TEST:-0}" == 10 ]];then
 python3 "$root/dev-harness/smart-card-nor-program.py" "$tmp/structural-0533/smart-card-nor-program.inc"
 cat "$root/dev-harness/smart-generated-card-nor.inc" >>"$core"
 for name in open marker mount eject revision flags reads writes run keys rtc nor rtc_slot restore cycles nor_revision nor_phase frame media_matches fault discard; do flags+=("-Wl,--export=smart_card_nor_$name");done
elif [[ "${SMART_GENERATED_TEST:-0}" == 9 ]];then
 python3 "$root/dev-harness/smart-mutable-cpu-program.py" "$tmp/structural-0533/smart-mutable-cpu-program.inc"
 cat "$root/dev-harness/smart-generated-mutable-cpu.inc" >>"$core"
 for name in open mount eject revision flags reads writes run keys rtc nor rtc_slot restore cycles nor_revision nor_phase frame media_matches discard; do flags+=("-Wl,--export=smart_mut_cpu_$name");done
elif [[ "${SMART_GENERATED_TEST:-0}" == 5 || "${SMART_GENERATED_TEST:-0}" == 7 ]];then
 if [[ "${SMART_GENERATED_TEST:-0}" == 7 ]];then flags+=(-Wl,--export=web_stock_card_restore_once);fi

 for name in sm_cycles web_reserve web_open web_frame web_flash_revision web_flash_phase web_rtc_slot \
 web_stock_card_media web_stock_card_revision web_stock_card_flags web_stock_card_mount web_stock_card_eject \
 web_stock_card_reads web_stock_card_writes web_stock_card_fault web_stock_card_run web_stock_card_keys web_stock_card_rtc_snapshot \
 web_stock_card_nor_snapshot web_stock_card_discard;do flags+=("-Wl,--export=$name");done
else
for name in sm_cycles web_reserve web_open web_close web_run web_keys web_frame web_flash_revision web_flash_phase web_rtc_slot \
 web_fixture_card_revision web_fixture_card_flags web_fixture_card_mount web_fixture_card_eject web_fixture_card_reads \
 web_fixture_card_rtc_snapshot web_fixture_card_rtc_install; do flags+=("-Wl,--export=$name");done
fi
export ZIG_GLOBAL_CACHE_DIR=${ZIG_GLOBAL_CACHE_DIR:-$tmp/zig-global} ZIG_LOCAL_CACHE_DIR=$tmp/zig-local
"$zig" cc -target wasm32-wasi -O3 -Wl,--strip-all -DSM_FAST -DSM_NO_MAIN -mexec-model=reactor \
 -I"$tmp/speed-trial-2057/engine-source" "${flags[@]}" "$core" -lm -o "$1"
sha256sum "$1"
