#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
zig=${ZIG:-zig}
[[ "$("$zig" version)" == 0.15.2 && "$#" == 2 && "$2" == /* ]]
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
case "$1" in
  fouru)
    cd "$root"
    [[ "$(git ls-files -z fouru-source | xargs -0 sha256sum | sha256sum | cut -d' ' -f1)" = 8d4aadaa4f19ae8f0e32aea455a1238236378fbaace838a8a6ec180cbbaadb49 ]]
    git ls-files -z fouru-source | xargs -0 cp --parents -t "$tmp"
    source="$tmp/fouru-source"; core="$source/stock_wasm_v2.c"; macro=PANE_4U
    sed -i 's/^EX int fouru_open(/static int lab_open(/;s/^EX uint32_t fouru_save(/static uint32_t lab_save(/;s/^EX int fouru_restore(/static int lab_restore(/' "$core"
    original=(fouru_rom_input fouru_sha_input fouru_snap_io fouru_max_snap fouru_tick fouru_keys fouru_frame fouru_clock fouru_cycles)
    ;;
  plus)
    archive="$root/normal-color/fouruplus-clock-source-v2.tar.gz"
    printf '%s  %s\n' 282158a3a879913d8dd0f833f6e26bd5c0af30f5316c3daf83446716e3f6ca51 "$archive" | sha256sum -c
    tar -xzf "$archive" -C "$tmp"
    source="$tmp"; core="$source/clock-prototype/phone-core.c"; macro=PANE_PLUS
    sed -i 's/^EX int color_open(/static int lab_open(/;s/^EX uint32_t color_save(/static uint32_t lab_save(/;s/^EX int color_restore(/static int lab_restore(/' "$core"
    original=(color_rom color_digest color_blob color_max color_tick color_keys color_frame color_clock color_cycles)
    ;;
  *) exit 1 ;;
esac
model="$root/dev-harness/pn512-register-lab.inc"
if [[ "${NFC_GENERATED_TEST:-0}" == 3 || "${NFC_GENERATED_TEST:-0}" == 4 || "${NFC_GENERATED_TEST:-0}" == 5 || "${NFC_GENERATED_TEST:-0}" == 6 || "${NFC_GENERATED_TEST:-0}" == 7 ]];then model="$root/dev-harness/pn512-register-rf-lab.inc";fi
python3 "$root/dev-harness/nfc-pane-inject.py" "$source/third_party/tama/tc_periph.c" \
 "$model" "$root/dev-harness/nfc-pane-native.inc"
printf '\n' >>"$core"
cat "$root/dev-harness/nfc-pane-sidecar.inc" >>"$core"
flags=()
if [[ "${NFC_GENERATED_TEST:-0}" == 1 ]]; then flags+=(-UNDEBUG "-ffile-prefix-map=$tmp=." "-ffile-prefix-map=$root=.");fi
if [[ "${NFC_GENERATED_TEST:-0}" == 1 ]];then
 printf '\n' >>"$core"
 cat "$root/dev-harness/nfc-pane-generated-probe.inc" >>"$core"
 flags+=(-Wl,--export=nfc_fixture_prepare -Wl,--export=nfc_fixture_run -Wl,--export=nfc_fixture_uart_reply_queue)
fi
if [[ "${NFC_GENERATED_TEST:-0}" == 2 || "${NFC_GENERATED_TEST:-0}" == 3 || "${NFC_GENERATED_TEST:-0}" == 4 || "${NFC_GENERATED_TEST:-0}" == 5 || "${NFC_GENERATED_TEST:-0}" == 7 ]];then
 printf '\n' >>"$core"
 cat "$root/dev-harness/nfc-pane-interactive.inc" >>"$core"
 for name in model connect write start advance read finish abort; do flags+=("-Wl,--export=nfc_ix_$name");done
fi
if [[ "${NFC_GENERATED_TEST:-0}" == 3 || "${NFC_GENERATED_TEST:-0}" == 4 || "${NFC_GENERATED_TEST:-0}" == 5 || "${NFC_GENERATED_TEST:-0}" == 7 ]];then
 cat "$root/dev-harness/nfc-pane-rf-probe.inc" >>"$core"; flags+=(-UNDEBUG "-ffile-prefix-map=$tmp=." "-ffile-prefix-map=$root=." -Wl,--export=nfc_ix_rf_byte_cycles -Wl,--export=nfc_ix_rf_irq);
fi
if [[ "${NFC_GENERATED_TEST:-0}" == 4 || "${NFC_GENERATED_TEST:-0}" == 5 ]];then
 flags+=(-DNFC_GENERATED_DEP_STREAM -Wl,--export=nfc_ix_frame_delay -Wl,--export=nfc_ix_offer_air)
fi
if [[ "${NFC_GENERATED_TEST:-0}" == 5 ]];then
 flags+=(-DNFC_GENERATED_DEP_SESSION -Wl,--export=nfc_ix_next_turn)
fi
if [[ "${NFC_GENERATED_TEST:-0}" == 6 || "${NFC_GENERATED_TEST:-0}" == 7 ]];then
 flags+=(-DNFC_GENERATED_DEP_STREAM -DNFC_DIAGNOSTIC_PACED_STOCK -Wl,--export=nfc_pane_offer_paced -Wl,--export=nfc_pane_paced_completed -Wl,--export=nfc_pane_paced_consumed)
 flags+=(-UNDEBUG "-ffile-prefix-map=$tmp=." "-ffile-prefix-map=$root=.")
fi
offer_symbol=();if [[ "${NFC_GENERATED_TEST:-0}" != 6 && "${NFC_GENERATED_TEST:-0}" != 7 ]];then offer_symbol=(nfc_pane_offer);fi
if [[ "${NFC_GENERATED_TEST:-0}" == 7 ]];then
 flags+=(-DNFC_DIAGNOSTIC_PACED_PROBE -DNFC_GENERATED_DEP_SESSION -Wl,--export=nfc_ix_next_turn -Wl,--export=nfc_ix_discard_via_register -Wl,--export=nfc_ix_prepare_checkpoint -Wl,--export=nfc_ix_overflow_via_register)
fi
for sym in "${original[@]}" nfc_pane_open nfc_pane_begin nfc_pane_io nfc_pane_take nfc_pane_turn \
 "${offer_symbol[@]}" nfc_pane_finish nfc_pane_abort nfc_pane_state nfc_pane_save nfc_pane_restore; do flags+=("-Wl,--export=$sym");done
export ZIG_GLOBAL_CACHE_DIR=${ZIG_GLOBAL_CACHE_DIR:-$tmp/zig-global} ZIG_LOCAL_CACHE_DIR=$tmp/zig-local
"$zig" cc -target wasm32-wasi -O3 -DRTC_MS "-D$macro" -mexec-model=reactor -Wl,-z,stack-size=1048576 \
 -Wl,--strip-all "${flags[@]}" "$core" -o "$2"
sha256sum "$2"
