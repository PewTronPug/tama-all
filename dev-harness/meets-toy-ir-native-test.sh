#!/bin/sh
# Original UART functions only. Never extracts retail images, app records or protected code.
set -eu
repo=${1:?Usage: meets-toy-ir-native-test.sh /path/to/Paramix-Studio}
repo=$(cd "$repo" && pwd)
cd "$(dirname "$0")"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
git -C "$repo" --no-replace-objects show 8f7c6a61a9eedf2d5f9b7ceba197385dd153255f:t18/src/core/t18soc.c |
  sed -n '/\/\* ---------------- UART \/ IrDA/,/\/\* ---------------- clock tree/{ /clock tree/d; p; }' > "$tmp/meets-toy-ir.inc"
printf '%s  %s\n' 834ddb90164a6998791daa3824d3329d24c7dcb78e14cee1c12450440b6e472e "$tmp/meets-toy-ir.inc" | sha256sum -c -
${CC:-cc} -std=c11 -Wall -Wextra -Werror -fsanitize=undefined -fno-sanitize-recover=undefined -I "$tmp" meets-toy-ir-native-test.c -o "$tmp/test"
"$tmp/test"
