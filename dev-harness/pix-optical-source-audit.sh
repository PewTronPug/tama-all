#!/bin/sh
# Compare only camera helper bodies of the original corresponding-source WAT.
set -eu
cd "$(dirname "$0")/.."
src=pkg/pocketpet-v53-corresponding-source.tar.gz
printf '%s  %s\n' c917a5f6b0e83d189974dbe25f7e5f1059cd9a37f11d7768fe2c160752c25f4b "$src" | sha256sum -c -
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
for artifact in pix_fast_bg pocketpet_wasm_bg; do
    tar xOf "$src" "wat/$artifact.wat" |
      awk '/^  \(func \$ci_(init|event|shutter|dma)[ )]/{capture=1; count++; print; next} /^  \(func /{capture=0} capture{print} END{if(count!=4)exit 1}' > "$tmp/$artifact.ci"
    printf '%s  %s\n' d03aba9176cfdd27ed7eefe2e4a3e0b9f38e2ec14ccb717a8096ccda60d169ab "$tmp/$artifact.ci" | sha256sum -c -
done
cmp "$tmp/pix_fast_bg.ci" "$tmp/pocketpet_wasm_bg.ci"
echo "SOURCE MATCH ONLY: four identical CI helper bodies. No Party-specific camera endpoint or optical state proven."
