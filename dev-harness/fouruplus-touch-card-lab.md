# Independent 4U+ Touch Card receiver contract

This path admits only an independently identified 4U+ card SKU/source and
one genuinely witnessed native menu/item for its exact stock revision. The
separate original 4U Aikatsu proof is not card compatibility evidence for
4U+. [Bandai's 4U communication FAQ](https://www.bandai.co.jp/support/top/faqs/detail/557)
scopes toy-peer communication to the 4U series; that is not an exact
sender/receiver pair or an edition/direction-specific Touch Card test.
No bidirectional cross-model transfer is inferred here.

The diagnostic runs the exact separate archived **4U+** WASM before
admission: own 30MHz profile, PN512 FIFO/pacing/IRQ and 23-byte generated RX,
with no RF, NFC ID or content evidence. The shipped 4U+ browser checkpoint
core has no full NFC peer input/output. It needs a real receiver adapter
based on a lawful original 4U+ physical capture. Trace bytes remain opaque;
no proprietary NFC/APDU frame has been invented or decoded.

Require exact local 8MiB 4U+ firmware plus measured model/revision, a separate
authorized disposable stock receiver and physical card capture, exact menu
absence→one→one after fresh cold reload→absence after fresh exact rollback
with displaced retention. The actual shipped 4U+ core must natively restore
independently admitted full **CCP1** bytes at baseline/displaced/rollback
and recapture original digest. Native original 4U **4UQ1** is a hard reject.
Artifact and manifest scope, checkpoint/ROM and PN512 fixture binary remain
separate from original 4U. No live slot, generic adapter or save writer.

`node --test dev-harness/fouruplus-touch-card-lab.test.mjs` runs the actual
archived timing diagnostic and generated native rejection contracts,
including fabricated CCP1 rejected by untouched production core. Physical
stock receiver, trace, observed card item and human-reviewed save/reload/rollback
are still missing. No transfers or lock changes are credited.
