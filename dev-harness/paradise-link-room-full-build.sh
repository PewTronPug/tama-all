#!/usr/bin/env bash
# Owner-local, firmware-free native runtime rebuild. No deployment/key helpers.
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
[[ "$#" == 4 ]] || { echo 'Usage: build /absolute/owner-source.tar.gz /absolute/empty-output /absolute/wasi-sdk /absolute/wasm-bindgen' >&2;exit 1; }
archive=$(realpath "$1");out=$(realpath -m "$2");wasi=$(realpath "$3");bindgen=$(realpath "$4")
[[ "$2" = /* && ! -e "$out" ]] || { echo 'Output must be a new absolute directory.' >&2;exit 1; }
printf '%s  %s\n' 298e41e68010d9e48280258ddabcc12e3eceda25a651a3d0a0258759233aea70 "$archive"|sha256sum -c
[[ "$(rustc --version)" == 'rustc 1.100.1 '* && "$(cargo --version)" == 'cargo 1.100.1 '* && "$("$bindgen" --version)" == 'wasm-bindgen 0.2.130' ]]
"$wasi/bin/clang" --version | grep -q 'clang version 21.1.4-wasi-sdk'
# The original normalize script replaces five fixed-width data paths; a
# 41-byte CARGO_HOME without its trailing slash reproduces the original width.
# Populate this exact cache from the archive's Cargo.lock before offline build.
[[ -n "${CARGO_HOME:-}" && "$CARGO_HOME" = /* && "${#CARGO_HOME}" == 41 && "$CARGO_HOME" != */ ]] || { echo 'Exact original requires absolute CARGO_HOME length 41 (excluding slash).' >&2;exit 1; }
tmp=$(mktemp -d);trap 'rm -rf -- "$tmp"' EXIT
tar -xzf "$archive" -C "$tmp" link-room-source/runtime-src link-room-source/glue/build-stock-runtime.sh link-room-source/normalize-wasm-paths.py
src="$tmp/link-room-source";mkdir -p "$out"
build(){
 local target="$1"
 bash "$src/glue/build-stock-runtime.sh" "$src/runtime-src" "$target" "$wasi" "$bindgen"
 python "$src/normalize-wasm-paths.py" "$target/pocketpet_wasm_bg.wasm" "$target/normalized.wasm"
}
# Reproduce exact owner runtime first; mismatch aborts rather than comparing a
# candidate against an arbitrarily different binary.
build "$out/baseline"
printf '%s  %s\n' ad0cc942fa7875522b2c89c83abef6efdc59e279d1eae5ff9340dbbcc65f8188 "$out/baseline/pocketpet_wasm.js" | sha256sum -c
printf '%s  %s\n' 7724e269d74ea2d627ba62dbbd8bad021867f01877c351f2622468cd3b4a7545 "$out/baseline/normalized.wasm" | sha256sum -c
# Explicit, exact source-only patches; never touch the user's deployed Site.
(cd "$src"
 for fix in paradise-link-room-uart-discard.patch paradise-link-room-uart-epoch.patch paradise-link-room-wire-pending.patch paradise-link-room-web-epoch.patch; do
  patch --batch --forward -p1 < "$root/dev-harness/$fix"
 done)
build "$out/candidate"
sha256sum "$out/candidate/pocketpet_wasm.js" "$out/candidate/normalized.wasm"
printf '%s\n' 'UNLOADED / DIAGNOSTIC BUILD ONLY. No stock firmware or transfer verification.'
