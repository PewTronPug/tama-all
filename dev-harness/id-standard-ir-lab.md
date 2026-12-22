# Standard iD restaurant meal IR fixture (private)

The public GPL [upstream iD downloader](https://github.com/maragotchi/tamaemu/blob/7a068d0dc8a19cb72b5d3b62e1a20dc7e0bf6ce9/tools/dlc.c)
routes group/category/flag at offsets `0x4e/0x4f/0x51`; this fixture
admits the restaurant meal `01/01/01` with the iD empty record identity.
The complete original JPEG is individually fingerprinted. No category or
payload filename proves source. Do not interpret trailing arbitrary
bytes, iD L (`0x50` category), photo outfits/backdrops/movies, snacks,
iD Melody, or P's as this fixture. No proprietary content is bundled.

The exact shipped Color WASM is digest-pinned before compiling and
opens the separate 8 MiB iD geometry through `createNormalColorCore('id', ...)`
at zero guest cycles, confirming image geometry only. The public upstream
iD data tool uses a 4 MiB image and distinct reset-vector geometry.
Never mirror, convert or apply upstream iD slot offsets to this runtime.
The existing `dev-harness/id-color-geometry-test.sh` verifies that difference
with original C source and the shipped binary. In the archived peripheral
lab the original iD runtime profile follows the PN512 stub path, not
the P's/iD L conditional IR path; no P's fixture can bridge this gap.
The shipped Color WASM has no IR ingress/egress ABI.

A stock run needs the actual model-specific IR transport implementation
or independently isolated compatible source, plus a legitimate original
standard iD transmitter or complete independently matched receiver
capture for this exact meal, no iD L reuse. Supply a disposable measured
iD firmware/save pair, use native controls and confirm the Restaurant
meal name and count zero→one→one after fresh cold reload. Preserve the
displaced save, restore exact original into another independent guest
and confirm absence. No writer, return flow or hypothetical retail
response is synthesized here. `exerciseIdStandardIr` never self-promotes
beyond an acceptance candidate, which needs independent retail review.

`node --test dev-harness/id-standard-ir-lab.test.mjs` uses exact shipped
geometry WASM and generated inputs only. Missing: a real standard iD
native receiver endpoint, matching authorized disposable stock and the
original independently reviewed physical receive session. No retail
pass, no feature unlock.
