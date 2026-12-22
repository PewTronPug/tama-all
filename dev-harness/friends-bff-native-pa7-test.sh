#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
archive="$root/pkg/pocketpet-v53-corresponding-source.tar.gz"
printf '%s  %s\n' c917a5f6b0e83d189974dbe25f7e5f1059cd9a37f11d7768fe2c160752c25f4b "$archive" | sha256sum -c
tmp=$(mktemp -d);trap 'rm -rf -- "$tmp"' EXIT
tar -xzf "$archive" -C "$tmp" runtime-src/native runtime-src/third_party/t7
c="$tmp/runtime-src/third_party/t7";native="$tmp/runtime-src/native"
printf '%s  %s\n' ed748f5f196b906b2362d24b6cef429b94d827f3fd02703569a97bf93a3d081c "$c/t7_memory.c" | sha256sum -c
python3 "$root/dev-harness/friends-bff-native-pa7-program.py" "$tmp/friends-bff-program.inc"
python3 - "$c/t7_memory.c" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text();old='return (mask & value) | (~mask & input);';assert s.count(old)==1
# Only this generated native build has a source-specific PA7 digital input.
s=s.replace(old,'return friends_generated_pa7((mask & value) | (~mask & input),mask);')
p.write_text('#include <stdint.h>\nextern uint8_t friends_generated_pa7(uint8_t,uint8_t);\n'+s)
PY
"${CC:-gcc}" -std=c11 -O1 -g -DT7_VIDEO_CYCLES -DT7_STOP -fsanitize=undefined -fno-sanitize-recover=all \
 -I"$tmp" -I"$c" -I"$native" "$root/dev-harness/friends-bff-native-pa7.c" "$c"/{t7,t7_cpu,t7_eeprom,t7_sound,figure_data,t7_memory}.c "$native"/{t7_adapter,web_t7,web_t7_host}.c -lm -o "$tmp/test"
"$tmp/test"
