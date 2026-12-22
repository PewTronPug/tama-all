#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
archive="$root/normal-color/color-clock-source.tar.gz"
printf '%s  %s\n' b37a61d88dc39425ac915f84d08099d4b1ed160627460f6e53176819f2098209 "$archive" | sha256sum -c
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
tar -xzf "$archive" -C "$tmp" ./third_party/tama/
"${CC:-gcc}" -std=c11 -O1 -g -DTC_HOST -DTC_IRLINK -DRTC_MS -fsanitize=undefined -fno-sanitize-recover=all \
  -I"$tmp/third_party/tama" "$root/dev-harness/color-ir-native-endpoint-test.c" -lm -o "$tmp/lab"
"$tmp/lab"
