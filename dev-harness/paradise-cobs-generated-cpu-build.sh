#!/usr/bin/env bash
set -euo pipefail
root=$(cd "$(dirname "$0")" && pwd)
: "${ZIG:?exact Zig 0.15.2 required}"
test "$("$ZIG" version)" = 0.15.2
out=${1:?output binary path}
extra=(); if [ "${2:-receiver}" = initiator ]; then extra+=(-DGENERATED_COBS_INITIATOR); elif [ "${2:-receiver}" = negotiated-initiator ]; then extra+=(-DGENERATED_COBS_INITIATOR -DGENERATED_COBS_NEGOTIATED); elif [ "${2:-receiver}" = negotiated-receiver ]; then extra+=(-DGENERATED_COBS_NEGOTIATED); elif [ "${2:-receiver}" != receiver ]; then exit 2; fi
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT
"$ZIG" cc -target thumb-freestanding-eabi -mcpu=cortex_m3 -Os -ffreestanding -fno-builtin -fno-stack-protector -fdata-sections -ffunction-sections -nostdlib "${extra[@]}" -Wl,--gc-sections -Wl,--entry=entry -Wl,-T,"$root/paradise-tcp-generated-cpu.ld" "$root/paradise-cobs-generated-cpu.c" -o "$tmp/image.elf"
python - "$tmp/image.elf" "$out" <<'PY'
import struct,sys
from pathlib import Path
b=Path(sys.argv[1]).read_bytes();assert b[:6]==b'\x7fELF\x01\x01'
entry,phoff=struct.unpack_from('<II',b,24);phents,phnum=struct.unpack_from('<HH',b,42)
rom=bytearray(0x8000);used=0
for i in range(phnum):
 typ,off,vaddr,paddr,filesz,memsz,flags,align=struct.unpack_from('<8I',b,phoff+i*phents)
 if typ!=1 or filesz==0:continue
 if paddr<0x80 or paddr+filesz>len(rom):raise SystemExit('Unexpected generated image segment '+str((vaddr,paddr,filesz)))
 rom[paddr:paddr+filesz]=b[off:off+filesz];used=max(used,paddr+filesz)
assert entry&1 and 0x80<=entry<used
struct.pack_into('<II',rom,0,0x1801f000,entry);Path(sys.argv[2]).write_bytes(rom[:used])
PY
