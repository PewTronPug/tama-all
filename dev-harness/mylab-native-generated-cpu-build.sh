#!/usr/bin/env bash
# Separate generated-only Rust diagnostic; requires reviewed Rust 1.100.1.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
archive="$root/my-lab/native/mylab-native-corresponding-source.tar.gz"
printf '%s  %s\n' 50ea56d7d9a68f7037b827745fed2a2b4284a0762777c0f5d6c65d4b21b96e63 "$archive" | sha256sum -c
[[ $# == 1 && "$1" = /* && "$(rustc --version)" == 'rustc 1.100.1 '* ]]
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT
tar xf "$archive" -C "$tmp" runtime-src/crates/capybara-core runtime-src/Cargo.lock
cd "$tmp/runtime-src"
# The generated diagnostic never uses wall-clock/UI JS. Disable only the
# chrono wasm JS binding dependency, not any Capybara machine logic.
sed -i 's/chrono = { version = "0.4", features = \["serde"\] }/chrono = { version = "0.4", default-features = false, features = ["serde","clock","std"] }/' crates/capybara-core/Cargo.toml
mkdir -p generated/src
cp "$root/dev-harness/mylab-native-generated-cpu.rs" generated/src/lib.rs
cat > Cargo.toml <<'TOML'
[workspace]
resolver="2"
members=["crates/capybara-core","generated"]
[profile.release]
lto="thin"
codegen-units=1
strip="symbols"
TOML
cat > generated/Cargo.toml <<'TOML'
[package]
name="mylab-generated-native-diagnostic"
version="0.1.0"
edition="2021"
[lib]
crate-type=["cdylib"]
[dependencies]
capybara-core={path="../crates/capybara-core"}
serde={version="1",features=["derive"]}
serde_json="1"
TOML
export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-$tmp/target}"
if [[ -f "$root/dev-harness/mylab-native-generated-cpu.Cargo.lock" ]]; then
 cp "$root/dev-harness/mylab-native-generated-cpu.Cargo.lock" Cargo.lock
 lockflag=(--locked)
else
 lockflag=()
fi
export RUSTFLAGS="--remap-path-prefix=$tmp=/generated-mylab-source"
cargo build --offline "${lockflag[@]}" --release --target wasm32-unknown-unknown -p mylab-generated-native-diagnostic
if [[ -n "${MYLAB_GENERATED_LOCK_OUT:-}" ]];then cp Cargo.lock "$MYLAB_GENERATED_LOCK_OUT";fi
cp "$CARGO_TARGET_DIR/wasm32-unknown-unknown/release/mylab_generated_native_diagnostic.wasm" "$1"
sha256sum "$1"
