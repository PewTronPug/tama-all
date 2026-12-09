#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
zig_bin=${ZIG:-zig}
if [[ "$("$zig_bin" version)" != 0.15.2 ]]; then
    echo 'Use Zig 0.15.2' >&2
    exit 1
fi
exports=(strcasecmp_l strncasecmp_l fouru_rom_input fouru_sha_input fouru_snap_io
    fouru_max_snap fouru_open fouru_save fouru_restore fouru_restore_legacy
    fouru_tick fouru_keys fouru_frame fouru_sound fouru_care fouru_clock fouru_cycles)
flags=()
for symbol in "${exports[@]}"; do
    flags+=("-Wl,--export=$symbol")
done
"$zig_bin" cc -target wasm32-wasi -O3 -g -DRTC_MS -mexec-model=reactor \
    -Wl,-z,stack-size=1048576 "${flags[@]}" stock_wasm_v2.c -o "$1"
