# Separate 4U / 4U+ captured PN512 host UART replay

The native modeled host FIFO is **not RF**. This diagnostic cannot establish
FeliCa/NFC touch-card air-interface behavior or a retail item installation.
Use the existing Dev Harness reviewed native capture form, selecting the
exact 4U (4UQ1) or 4U+ (CCP1) option. Both share a disciplined trace
executor, but never exchange checkpoint serializers, schema identities,
native executables, touch counts, or allowlists. No stock ROM, media,
capture, or checkpoint is bundled.

Requires explicitly authorized disposable 8 MiB firmware, independently
identified region/revision, exact native baseline, and original matched
host UART trace including both sides. A SHA check alone is not provenance.
Trace JSON top-level keys are schema, model, format, firmwareSha256,
baselineSha256, and steps. Only tama-fouru-pn512-host-stock-diagnostic-v1
with model fouru / format 4UQ1 or tama-fouruplus-pn512-host-stock-diagnostic-v1
with fouruplus / CCP1 are admitted. The trace is also SHA-256 checked against
a separately reviewed value before guest construction. No cross-family promotion.

Every step specifies its contiguous exact native at cycle delta.
A tick uses amountUs and the expected resulting after cycle delta.
A tx asserts the original observed turn (sequential, starting at 1)
and exact opaque host FIFO bytes (1–64). A matching rx supplies the
reviewed original response for that exact outstanding turn. No APDU or
RF/NFC protocol is guessed, and no host timing is inferred from a timer.
Cancellation is checked between bounded steps and UI yields. Wrong turn,
cycle, byte, model, hash, actual byte-view capacity, trailing output or
unread FIFO at finish causes disposal. The separately bounded native core
never receives 4U+ data under 4U or vice versa.

A successful actual capture diagnostic can return the baseline/after/fresh
restore/rollback native LCD frames, and lets the user separately download
the displaced checkpoint. The original source baseline is unchanged;
fresh instances must reproduce their exact same-family checkpoint.
No normal saves/keys/RTC/IndexedDB are read or written. Native menu
observation and real post-reload game behavior still require independent D2;
receipt always says STOCK DIAGNOSTIC ONLY and rfVerified:false,
guestVerified:false, unlocks:false.

The generated grammar has a different schema suffix generated-v1, fixed
all-zero stock identities, explicit generated register write/start/read
operations and amountCycles; none can enter stock grammar. Real native
generated replay demonstrated independent 4U and 4U+ two-byte TX/one-byte
RX at 2 peripheral cycles. Wrong turn, transmit value, checkpoint family
and unread FIFO are refused. Actual cloud Chromium/Linux WebKit ran both
native binaries and the actual user form negative independently for
4U-versus-CCP1 and 4U+-versus-4UQ1. No physical phone or stock result.
Independent D2 also caught an overridable typed-array length cap on the
earlier private IR runner; both capture runners now inspect the actual
native array view geometry before allocation.

Run NFC_INTERACTIVE_WASM_DIR=/path/to/generated-native-binaries node --test
dev-harness/nfc-host-trace-replay.test.mjs, with that environment for
nfc-host-trace-replay-browser.py; run nfc-host-trace-intake-browser.py
for actual UI negatives. TAMA_TEST_ENGINE=webkit is Linux WebKit,
not iPhone Safari.
