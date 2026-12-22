# Tama-Go reviewed native Figure slot diagnostic

Use the separate Dev Harness Tama-Go form with authorized disposable 655,360
byte firmware, exact 6,532 byte native T7P1, original reviewed figure bytes
and an independently measured matching physical capture reference. The native
Tama-Go core and media are bound by SHA-256; no Friends or other model is
allowed, no generic figure product-ID substitution. Figure type must be the
original measured native slot type 1–3, not a guessed retail product ID.
No stock ROM, figure dump, save or capture is distributed.

The capture reference JSON keys are schema, model, revision, figureType,
figureSha256, firmwareSha256, baselineSha256, reference. For an actual
diagnostic the schema is tamago-figure-authorized-stock-diagnostic-v1 and the
model is tamago. The reference should identify the original independent
observation of correct figure slot insertion/detection; the matching digest
must be entered. A SHA does not prove provenance or authorize an unlock.

Open the isolated game, use its actual A/B/C and Play/Pause controls, and
record the baseline native menu. Insert only through the actual compiled
quiet native slot adapter. Review the new native figure menu. Before the
cold-reload step, return to a safe quiet edge and pause. A selected, powered,
or unread SPI slot must refuse and discard the diagnostic, never force an
ejection/checkpoint. The isolated native instance then ejects the card,
captures a displaced T7P1, restores that exact checkpoint in a distinct new
WASM instance, and reattaches the exact same reviewed media. Observe the
returned figure menu. Rollback safely ejects and loads the original T7P1
in a third fresh instance. The source baseline remains untouched. Only
after rollback and observation can the isolated displaced checkpoint be
downloaded. UI/operator observations do not certify themselves; the
receipt remains STOCK DIAGNOSTIC ONLY, never grants a transfer lock, and
requires an independent D2 native menu / persistence review.

Generated tests use tamago-figure-generated-v1, generated fixture media,
native T7P1 and no guest execution or real menu claim. Actual pinned
generated native insert/eject, cold reattachment, exact baseline rollback,
cancel and Friends refusal passed Node and cloud Chromium/Linux WebKit.
The actual form refused Friends-labeled capture before opening and canceled
mid-file read; no normal IndexedDB writes. Actual stock gameplay and
physical devices remain pending. Run node --test
dev-harness/t7-figure-diagnostic.test.mjs; use t7-figure-diagnostic-browser.py
and t7-figure-intake-browser.py, TAMA_TEST_ENGINE=webkit for Linux WebKit.

## Actual generated Tama-Go 6502 figure CPU

`proveGeneratedTamaGoCpuFigure({binary,figureType,fault})` uses the
existing exact pinned private original T7 runtime and fixed generated
655,360-byte Tama-Go firmware/8 KiB figure media. No caller firmware,
figure dump, retail product ID, or Friends profile is accepted.

The actual 6502 program drives native EEPROM-safe Port B and chip-select
configuration, waits for native figure presence via Port A, and stores
its measured ID before power, ID suppression under power, and native
SPI ready status to WRAM. It issues native 0x03 24-bit SPI reads from
0x000004 (8 bytes) and 0x000ff8 (16 bytes crossing a 4 KiB boundary),
reads all replies via native SPI receive register, and stores 24 exact
generated media bytes to WRAM. It then deasserts CS, powers off the slot
and observes the restored figure ID. All three generated slot type
values 1/2/3 independently witness 0x20/0x40/0x60; these are archived
native slot signals, not retail cartridge product IDs.

A 500µs baseline native slice leaves the actual program waiting
(PC 49,178); after mount and 2,000µs native execution it reaches the
terminal loop (PC 49,537). The quiet eject allows exact full T7P1
capture: original battery bytes are unchanged, fresh terminal and
baseline checkpoints, LCD, and displaced retention compare exactly.
Absolute CPU cycles are not exported by this T7 ABI, so elapsed
guest slices and actual native PC are reported instead. An actual
partial native SPI command leaves receive bytes pending and card
power asserted; ejection and checkpoint are refused, then a fresh
native instance restores the exact baseline.

```sh
node --test dev-harness/t7-figure-generated-cpu.test.mjs dev-harness/t7-figure-browser-runtime.test.mjs
CHROMIUM_RUN=/path/to/chrome-headless-shell timeout 120 python -B dev-harness/t7-figure-generated-cpu-browser.py
```

These are actual generated CPU/peripheral proofs only. Retail
Tama-Go figure media, firmware, physical capture and native menu
effect remain unverified. No transfer lock is cleared.
