#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cargo="${CARGO:-cargo}"
rustc="${RUSTC:-rustc}"
[[ "$("$cargo" --version)" == 'cargo 1.85.1 '* && "$("$rustc" --version)" == 'rustc 1.85.1 '* ]] ||
 { echo 'Official Rust/Cargo 1.85.1 required for this isolated native test.' >&2; exit 1; }
export RUSTC="$rustc"
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
mkdir "$tmp/src"
base=runtime-src/crates/capybara-core/src/emulator/peripherals/uart.rs
for pair in 'paradise pkg/pocketpet-v53-corresponding-source.tar.gz c917a5f6b0e83d189974dbe25f7e5f1059cd9a37f11d7768fe2c160752c25f4b' 'my_lab my-lab/native/mylab-native-corresponding-source.tar.gz 50ea56d7d9a68f7037b827745fed2a2b4284a0762777c0f5d6c65d4b21b96e63'; do
 read -r profile path hash <<< "$pair"
 printf '%s  %s\n' "$hash" "$root/$path"|sha256sum -c
 mkdir "$tmp/src/$profile"
 tar -xOf "$root/$path" "$base" > "$tmp/src/$profile/uart.rs"
 printf '%s  %s\n' f90f881f999dd52d1ac0ed2a3444d50aa2fc85795ecc187d4af9daf9e5ca2e4f "$tmp/src/$profile/uart.rs"|sha256sum -c
 cp "$root/dev-harness/paradise-uart-native-tests.rs" "$tmp/src/$profile/generated.rs"
done
cat > "$tmp/src/lib.rs" <<'RS'
#[cfg(test)] mod paradise { pub(crate) mod uart; mod generated; }
#[cfg(test)] mod my_lab { pub(crate) mod uart; mod generated; }
#[cfg(test)] mod paired;
RS
cat > "$tmp/Cargo.toml" <<'TOML'
[package]
name = "tama-uart-test-only"
version = "0.0.0"
edition = "2021"
[dependencies]
serde = { version = "=1.0.228", features = ["derive"] }
TOML
cp "$root/dev-harness/paradise-uart-native-paired.rs" "$tmp/src/paired.rs"
cp "$root/dev-harness/paradise-uart-native.Cargo.lock" "$tmp/Cargo.lock"
cd "$tmp"
"$cargo" test --locked --lib
printf '%s\n' 'SYNTHETIC TEST ONLY: exact archived Paradise/My Lab UART modules; no stock firmware, game flows, transport unlock, or physical verification.'
