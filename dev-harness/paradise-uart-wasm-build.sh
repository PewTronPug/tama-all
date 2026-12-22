#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cargo="${CARGO:-cargo}"
rustc="${RUSTC:-rustc}"
[[ "$("$cargo" --version)" == 'cargo 1.85.1 '* && "$("$rustc" --version)" == 'rustc 1.85.1 '* ]] ||
 { echo 'Official Rust/Cargo 1.85.1 required for this isolated native test.' >&2; exit 1; }
[[ "$#" = 1 && "$1" = /* ]] || { echo 'Provide one absolute output path.' >&2; exit 1; }
sysroot=$("$rustc" --print sysroot)
[[ -d "$sysroot/lib/rustlib/wasm32-unknown-unknown/lib" ]] ||
 { echo 'Official Rust 1.85.1 wasm32-unknown-unknown std is required.' >&2; exit 1; }
export RUSTC="$rustc"
if [[ "${PARADISE_LINK_ROOM_EPOCH:-0}" == 1 && ( "${PARADISE_LINK_ROOM_TELEMETRY:-0}" != 1 || "${PARADISE_LINK_ROOM_DISCARD:-0}" != 1 ) ]];then
 echo 'Epoch probe requires the exact private generated discard fixture.' >&2; exit 1
fi
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
mkdir "$tmp/src"
base=runtime-src/crates/capybara-core/src/emulator/peripherals/uart.rs
if [[ "${PARADISE_LINK_ROOM_TELEMETRY:-0}" == 1 ]];then
 archive="${PARADISE_LINK_ROOM_SOURCE:?Provide exact owner-local Link Room source archive}"
 printf '%s  %s\n' 298e41e68010d9e48280258ddabcc12e3eceda25a651a3d0a0258759233aea70 "$archive"|sha256sum -c
 for profile in paradise my_lab;do
  mkdir "$tmp/src/$profile"
  tar -xOf "$archive" "link-room-source/$base" > "$tmp/src/$profile/uart.rs"
  printf '%s  %s\n' 3638066869e8d789c3d9292483040651d02cc2bb3bfd06fd74e5ccb02fdb1483 "$tmp/src/$profile/uart.rs"|sha256sum -c
  if [[ "${PARADISE_LINK_ROOM_DISCARD:-0}" == 1 ]];then
   patch --batch --forward "$tmp/src/$profile/uart.rs" "$root/dev-harness/paradise-link-room-uart-discard.patch"
   printf '%s  %s\n' 3931d536ded5a858eb9fe5a0046f296f50654d911bb433d85c3a44ce3d748224 "$tmp/src/$profile/uart.rs"|sha256sum -c
   if [[ "${PARADISE_LINK_ROOM_EPOCH:-0}" == 1 ]];then
    patch --batch --forward "$tmp/src/$profile/uart.rs" "$root/dev-harness/paradise-link-room-uart-epoch.patch"
    printf '%s  %s\n' 3528abbd0fcac3fd65fb6b290ddc96cb5130ae84040db9689958382d8b52eae5 "$tmp/src/$profile/uart.rs"|sha256sum -c
   fi
  fi
 done
 export PARADISE_UART_INTERACTIVE=1
else
for pair in 'paradise pkg/pocketpet-v53-corresponding-source.tar.gz c917a5f6b0e83d189974dbe25f7e5f1059cd9a37f11d7768fe2c160752c25f4b' 'my_lab my-lab/native/mylab-native-corresponding-source.tar.gz 50ea56d7d9a68f7037b827745fed2a2b4284a0762777c0f5d6c65d4b21b96e63'; do
 read -r profile path hash <<< "$pair"
 printf '%s  %s\n' "$hash" "$root/$path"|sha256sum -c
 mkdir "$tmp/src/$profile"
 tar -xOf "$root/$path" "$base" > "$tmp/src/$profile/uart.rs"
 printf '%s  %s\n' f90f881f999dd52d1ac0ed2a3444d50aa2fc85795ecc187d4af9daf9e5ca2e4f "$tmp/src/$profile/uart.rs"|sha256sum -c
 # Only our test functions change visibility for a bare WASM reactor.
 # Archive uart.rs remains exact, and Cargo's native tests run separately.
 sed -e '/^#\[test\]$/d' -e 's/^fn /pub(crate) fn /' \
   "$root/dev-harness/paradise-uart-native-tests.rs" >"$tmp/src/$profile/generated.rs"
done
fi
if [[ "${PARADISE_UART_INTERACTIVE:-0}" == 1 ]]; then
 cat > "$tmp/src/lib.rs" <<'RS'
#![allow(dead_code)]
mod paradise { pub(crate) mod uart; }
mod my_lab { pub(crate) mod uart; }
mod interactive;
RS
 if [[ "${PARADISE_LINK_ROOM_TELEMETRY:-0}" == 1 ]];then
  if [[ "${PARADISE_LINK_ROOM_DISCARD:-0}" == 1 ]];then
   if [[ "${PARADISE_LINK_ROOM_EPOCH:-0}" == 1 ]];then
    cp "$root/dev-harness/paradise-link-epoch.rs" "$tmp/src/interactive.rs"
   else
    cp "$root/dev-harness/paradise-link-discard.rs" "$tmp/src/interactive.rs"
   fi
  else
   cp "$root/dev-harness/paradise-link-telemetry.rs" "$tmp/src/interactive.rs"
  fi
 else
  cp "$root/dev-harness/paradise-uart-interactive.rs" "$tmp/src/interactive.rs"
 fi
else
cat > "$tmp/src/lib.rs" <<'RS'
#![allow(dead_code)]
mod paradise { pub(crate) mod uart; pub(super) mod generated; }
mod my_lab { pub(crate) mod uart; pub(super) mod generated; }
mod paired;

#[no_mangle]
pub extern "C" fn archived_uart_lab_run() -> u32 {
    paradise::generated::tx_exact_cycle_and_backpressure_boundary();
    paradise::generated::rx_enable_fifo_trigger_and_host_order();
    paradise::generated::guest_fifo_reset_preserves_line_and_explicit_detach_drains();
    my_lab::generated::tx_exact_cycle_and_backpressure_boundary();
    my_lab::generated::rx_enable_fifo_trigger_and_host_order();
    my_lab::generated::guest_fifo_reset_preserves_line_and_explicit_detach_drains();
    paired::two_original_uart_types_exchange_generated_bytes_with_bounded_local_host();
    7
}
RS
fi
cat > "$tmp/Cargo.toml" <<'TOML'
[package]
name = "tama-uart-test-only"
version = "0.0.0"
edition = "2021"
[lib]
crate-type = ["cdylib"]
[profile.release]
panic = "abort"
strip = true
[dependencies]
serde = { version = "=1.0.228", features = ["derive"] }
TOML
sed -e '/^#\[test\]$/d' -e 's/^fn /pub(crate) fn /' \
 "$root/dev-harness/paradise-uart-native-paired.rs" >"$tmp/src/paired.rs"
cp "$root/dev-harness/paradise-uart-native.Cargo.lock" "$tmp/Cargo.lock"
cd "$tmp"
export CARGO_TARGET_DIR="$tmp/target"
export RUSTFLAGS="--remap-path-prefix=$tmp=/synthetic-uart-lab"
if [[ "${PARADISE_LINK_ROOM_TELEMETRY:-0}" == 1 ]];then export RUSTFLAGS="$RUSTFLAGS --cfg link_telemetry";fi
"$cargo" build --locked --lib --release --target wasm32-unknown-unknown
cp "$tmp/target/wasm32-unknown-unknown/release/tama_uart_test_only.wasm" "$1"
sha256sum "$1"
