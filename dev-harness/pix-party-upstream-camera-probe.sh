#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
[[ "$#" == 1 ]]; repo=$(cd "$1" && pwd)
[[ "$(git -C "$repo" rev-parse HEAD)" = 051a652308737c4a21d20c64f2577df758bd77bb ]]
source="$repo/firmware/pix/pc_core"
printf '%s  %s\n' 3294270fd0b3f39903addb31441cf0dd58b68c75e3293ab0d0c5599370c90626 "$source/pix_hw.c" a4e59b0fe237d4b24084989705790f64278bd7958672c3339b28c1fb70870b07 "$source/pix_internal.h" 2502fcbf8e611153af980612dfb953ef38e0504ce454f78c53fe90739535e37d "$source/pix_machine.h" | sha256sum -c
# Original GPL source stays in the upstream checkout. Compile to a temporary
# local probe, with unrelated sections discarded; never redistribute binary.
tmp=$(mktemp -d);trap 'rm -rf -- "$tmp"' EXIT
"${CC:-gcc}" -std=c11 -O2 -ffunction-sections -fdata-sections -Wl,--gc-sections -I"$source" "$root/dev-harness/pix-party-upstream-camera-probe.c" -o "$tmp/probe"
"$tmp/probe"
