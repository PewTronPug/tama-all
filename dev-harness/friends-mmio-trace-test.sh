#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
archive="$root/pkg/pocketpet-v53-corresponding-source.tar.gz"
printf '%s  %s\n' c917a5f6b0e83d189974dbe25f7e5f1059cd9a37f11d7768fe2c160752c25f4b "$archive" | sha256sum -c
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
tar -xzf "$archive" -C "$tmp" runtime-src/native runtime-src/third_party/t7
c="$tmp/runtime-src/third_party/t7"
native="$tmp/runtime-src/native"
printf '%s  %s\n' ed748f5f196b906b2362d24b6cef429b94d827f3fd02703569a97bf93a3d081c "$c/t7_memory.c" | sha256sum -c
printf '%s  %s\n' ab0c74d2b170cbbe7229eccfb18cfc38a6cbe10e858b7f6d7fa3d86cf7edbeb6 "$c/t7.c" | sha256sum -c
python3 - "$c/t7_memory.c" "$c/t7.c" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1]);source=p.read_text()
for signature, write in [('uint8_t T7_HOT t7_io_read(uint16_t addr)', 'false'),
                          ('void T7_HOT t7_io_write(uint16_t addr, uint8_t value)', 'true')]:
    signature += '\n{'
    assert source.count(signature)==1
    source=source.replace(signature, signature+'\n  friends_trace_note(addr, '+write+');')
p.write_text('#include "friends-mmio-trace.h"\n'+source)
p=Path(sys.argv[2]); source=p.read_text()
signature='void t7_release(void)\n{'
assert source.count(signature)==1
p.write_text('#include "friends-mmio-trace.h"\n'+source.replace(signature,signature+'\n  friends_trace_cancel();'))
PY
"${CC:-gcc}" -std=c11 -O1 -g -DT7_VIDEO_CYCLES -DT7_STOP -fsanitize=undefined -fno-sanitize-recover=all \
  -I"$c" -I"$native" -I"$root/dev-harness" "$root"/dev-harness/friends-mmio-trace{,-test}.c \
  "$c"/{t7,t7_cpu,t7_eeprom,t7_sound,figure_data,t7_memory}.c \
  "$native"/{t7_adapter,web_t7,web_t7_host}.c -lm -o "$tmp/test"
"$tmp/test"
