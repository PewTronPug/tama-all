#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
upstream="$(cd -- "${1:?Supply pinned public maragotchi/tamaemu checkout}" && pwd)"
tmp=$(mktemp -d);trap 'rm -rf -- "$tmp"' EXIT
mkdir "$tmp/ps" "$tmp/idl"
cd "$root"
# No real firmware input: both previous native laboratories generate their own
# exact known blank image, own meal record and checkpoint into trapped temp.
CHROMIUM_RUN='' WEBKIT_RUN='' bash dev-harness/ps-dlc-ccp1-native-test.sh "$upstream" "$tmp/ps"
CHROMIUM_RUN='' WEBKIT_RUN='' bash dev-harness/idl-dlc-ccp1-native-test.sh "$upstream" "$tmp/idl"
node dev-harness/color-meal-slot-inspector-test.mjs "$tmp/ps" "$tmp/idl"
if [[ -n "${CHROMIUM_RUN:-}${WEBKIT_RUN:-}" ]]; then
  python3 dev-harness/color-meal-slot-inspector-browser.py "$tmp/ps" "$tmp/idl"
fi
