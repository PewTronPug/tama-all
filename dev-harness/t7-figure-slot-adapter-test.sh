#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
archive="$root/pkg/pocketpet-v53-corresponding-source.tar.gz"
expected=c917a5f6b0e83d189974dbe25f7e5f1059cd9a37f11d7768fe2c160752c25f4b
hash=$(sha256sum "$archive")
[[ ${hash%% *} == "$expected" ]] || { echo 'Unexpected T7 corresponding source hash' >&2;exit 1; }
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
tar -xzf "$archive" -C "$tmp" runtime-src/native runtime-src/third_party/t7
src="$tmp/runtime-src";c="$src/third_party/t7"
{ cat "$c/t7_memory.c"; printf '\n';cat "$root/t7-local/source/t7-spi-gate.inc"; cat "$root/dev-harness/t7-figure-slot-adapter.inc"; } > "$tmp/t7_memory.c"
"${CC:-gcc}" -std=c11 -O1 -g -DT7_VIDEO_CYCLES -DT7_STOP -fsanitize=undefined -fno-sanitize-recover=all \
  -I"$c" -I"$src/native" "$root/dev-harness/t7-figure-slot-adapter-test.c" "$tmp/t7_memory.c" \
  "$c"/{t7,t7_cpu,t7_eeprom,t7_sound,figure_data}.c "$src"/native/{t7_adapter,web_t7,web_t7_host}.c -lm -o "$tmp/t7-figure"
printf 'T7 corresponding source SHA-256: %s\n' "$expected"
"$tmp/t7-figure"
