#!/usr/bin/env bash
set -euo pipefail
here="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
root="$(cd -- "$1" && pwd)"; out="$2"; archive="$root/smart-local/smart-rtc-engine-source.tar.gz"
printf '%s  %s\n' fbff4ebba34bc8f096e1812c2506f17e839f52eb5ad63eacc1179951e0c3eaa1 "$archive" | sha256sum -c
zig=${ZIG:-zig}; [[ "$("$zig" version)" == 0.15.2 && "$out" == /* ]]
tmp="$(mktemp -d)";trap 'rm -rf "$tmp"' EXIT
tar -xzf "$archive" -C "$tmp" structural-0533/ speed-trial-2057/engine-source/
core="$tmp/structural-0533/web-engine.c"
python3 "$here/native-smart-speaker-program.py" "$tmp/structural-0533/d2-speaker-program.inc"
{ printf '\n';cat "$here/native-smart-speaker-candidate.inc"; } >>"$core"
flags=()
for f in open run keys pending drain pcm cycles status pc terminal card_absent nor_revision nor_phase rtc rtc_slot nor restore frame fresh_raw close; do flags+=("-Wl,--export=d2_speaker_$f");done
export ZIG_GLOBAL_CACHE_DIR=${ZIG_GLOBAL_CACHE_DIR:-$tmp/zig-global} ZIG_LOCAL_CACHE_DIR="$tmp/zig-local"
"$zig" cc -target wasm32-wasi -O3 -Wl,--strip-all -DSM_FAST -DSM_NO_MAIN -mexec-model=reactor \
 -I"$tmp/speed-trial-2057/engine-source" "${flags[@]}" "$core" -lm -o "$out"
sha256sum "$out"
