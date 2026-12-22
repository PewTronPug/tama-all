# P’s / iD L captured IR replay, disposable native diagnostic

Use the **reviewed native IR capture** form under Dev Harness, not the
ordinary player or an item/flash writer. This is a stock-fixture-ready
diagnostic; there is no bundled stock firmware, checkpoint, JPEG download,
or capture. Each model needs an independently identified region/revision,
lawfully authorized 8 MiB firmware and exact native detached CCP1, and a
matching original bidirectional receiver trace. A supplied SHA verifies
identity of the supplied bytes, not their source or D2 approval.

The local trace JSON has exactly `schema: "tama-color-ir-stock-diagnostic-v1"`,
`model: "ps"` or `"idl"`, `firmwareSha256`, `baselineSha256`, `attach`
(two noninterchangeable model-specific references: `modeFlag` and
`contextPointer`), and a bounded `steps` sequence. The selected reference
must come from the original measured/corroborated native receive session;
do not invent it. No source bytes are transmitted or saved to IndexedDB.
The top-level capture digest is independently supplied in the form.

Each step has `at`, the exact guest cycle delta from native attachment.
A `tick` step has `amountUs` and the exact resulting `after` guest cycle
delta. A `receive` step provides a bounded array of captured opaque bytes
to be offered only when the correct guest receiver is armed. A
`transmit` step asserts the exact original bytes that the guest emitted.
There is no invented IR protocol, guessed meal payload, or host
`setTimeout` pacing. A UI yield every 16 steps only permits cancel;
it does not advance the native clock. Unequal cycles, unmatched bytes,
foreign model/ROM/checkpoint, generated register operations, unsolicited
trailing TX and unclean detach fail closed. The runner discards all
private guest instances on any failure/cancel.

If the native trace completes, the local browser produces the displaced
checkpoint and before/after/fresh restore/rollback LCD frames from the actual
archived native core. Fresh independent instances must recapture both
baseline and displaced CCP1 byte-for-byte. The baseline source file is
retained untouched; download the isolated displaced checkpoint separately
for D2, never replace the original normal save. This still emits
`STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED` and never promotes a gate:
operator must independently observe native menu item/quantity, after cold
reload and after rollback; restore proof alone isn't native acceptance.
Actual stock fixture/trace/menu acceptance remains pending.

Generated replay uses a separate schema `tama-color-ir-generated-v1`, fixed
generated native attachment reference, **`amountCycles`**, and explicit
generated guest register operations which the stock grammar rejects.
It runs a pinned native archived WASM using generated local data only.
Both P’s and iD L reached exactly 321 cycles and 1 byte each direction;
altered TX, unread RX at detach, trailing unexpected TX, wrong attach,
cycle mismatch, abort and stock grammar cross-use were rejected. Node
and actual cloud Chromium/Linux WebKit passed. The actual Dev Harness
negative uses generated file objects: mismatched model fails before boot
and cancel during held local file read produces no output or normal DB
writes. No physical iPhone or stock proof.

Commands (generated artifact rebuilt by documented
`COLOR_IR_GENERATED_TEST=2` native build):
`COLOR_IR_INTERACTIVE_WASM=/path/to/generated.wasm node --test dev-harness/color-ir-capture-replay.test.mjs`.
Run `dev-harness/color-ir-capture-replay-browser.py` with the same env;
`dev-harness/color-ir-capture-intake-browser.py` verifies the real form
negatives. Set `TAMA_TEST_ENGINE=webkit` for Linux WebKit, not mobile Safari.
