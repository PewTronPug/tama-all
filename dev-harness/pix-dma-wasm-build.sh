#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
archive="$root/pkg/pocketpet-v53-corresponding-source.tar.gz"
printf '%s  %s\n' c917a5f6b0e83d189974dbe25f7e5f1059cd9a37f11d7768fe2c160752c25f4b "$archive" | sha256sum -c
wat2wasm=${WAT2WASM:-wat2wasm}
[[ "$("$wat2wasm" --version)" == "1.0.36 (git~1.0.37)" ]]
printf '%s  %s\n' 02085423b7d126226ab11d0fd15b0b7c1356ec23061aca582649b88163fed0b2 "$(command -v "$wat2wasm")" | sha256sum -c
[[ "$#" = 1 && "$1" = /* ]] || { echo 'Provide one absolute output path.' >&2; exit 1; }
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
tar xOf "$archive" wat/pix_fast_bg.wat | python3 -c '
import hashlib,re,sys
s=sys.stdin.buffer.read()
pattern=rb"^  \(func \$ci_dma .*?\n(?=  \(func )"
matches=re.findall(pattern,s,re.M|re.S)
assert len(matches)==1
body=matches[0]
assert hashlib.sha256(body).hexdigest()=="eaf3c7994f2d964e963f33f056cf49ff09dbc35847247653ec1d9b0b3c5a3d43"
sys.stdout.buffer.write(b"""(module
  (type $t3 (func (param i32) (result i32)))
  (memory (export "memory") 4 4)
  (global $g6 (export "context") (mut i32) (i32.const 0))
  (global $g7 (export "registers") (mut i32) (i32.const 0))
"""+body+b"""  (export "ci_dma" (func $ci_dma))
)
""")
' > "$tmp/fixture.wat"
"$wat2wasm" "$tmp/fixture.wat" -o "$1"
sha256sum "$1"
