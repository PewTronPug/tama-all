#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
archive=my-lab/native/mylab-native-corresponding-source.tar.gz
printf '%s  %s\n' 50ea56d7d9a68f7037b827745fed2a2b4284a0762777c0f5d6c65d4b21b96e63 "$archive"|sha256sum -c
tmp=$(mktemp -d);trap 'rm -rf -- "$tmp"' EXIT
tar xOf "$archive" runtime-src/crates/pocketpet-runtime/src/mylab_appdata.rs >"$tmp/original.rs"
printf '%s  %s\n' 4cc6c954411e0b09989b127c0273e035db16791d6721ba166150b83004123623 "$tmp/original.rs"|sha256sum -c
rustc=${RUSTC:-rustc}
"$rustc" --edition 2021 --test "$tmp/original.rs" -o "$tmp/unit"
"$tmp/unit"
# Appending only a generated driver allows its known test page to reach the
# original private helpers without staging any guest/loader/firmware code.
cp "$tmp/original.rs" "$tmp/driver.rs"
cat >>"$tmp/driver.rs" <<'RS'
fn main() {
    let reference=vec![255;FIRST+PAGES*PAGE];
    let mut data=reference.clone();
    let page=&mut data[FIRST+4*PAGE..FIRST+5*PAGE];
    page.fill(0);
    page[4..8].copy_from_slice(&5u32.to_le_bytes());
    page[0x80]=42;
    let crc=crc16(&page[4..]);
    page[0..2].copy_from_slice(&crc.to_le_bytes());
    page[2..4].copy_from_slice(&(!crc).to_le_bytes());
    let rom=[12;32];
    let generated=pack(&data,&reference,&rom);
    assert!(apply(&mut reference.clone(),&rom,&generated));
    assert!(!apply(&mut reference.clone(),&[13;32],&generated));
    let path=std::env::args().nth(1).unwrap();
    std::fs::write(path,generated).unwrap();
}
RS
"$rustc" --edition 2021 "$tmp/driver.rs" -o "$tmp/driver"
"$tmp/driver" "$tmp/generated"
node --input-type=module - "$tmp/generated" <<'JS'
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateSave} from './my-lab/native/mylab-appdata-storage.mjs';
const exact=readFileSync(process.argv[2]);
assert.equal(exact.length,4138);
assert(validateSave(exact,'0c'.repeat(32)));
assert(!validateSave(exact,'0d'.repeat(32)));
const damaged=new Uint8Array(exact);damaged[128]^=1;
assert(!validateSave(damaged,'0c'.repeat(32)));
console.log('SYNTHETIC TEST ONLY: browser APPDATA preflight agrees with exact archived Rust pack/apply for generated page and foreign identity; corrupted page rejected.');
JS
