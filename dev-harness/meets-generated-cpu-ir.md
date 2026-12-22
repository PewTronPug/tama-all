# Generated Meets/On ARM7 native toy UART diagnostic

**SYNTHETIC TEST ONLY.** This is not Meets Station, the mobile app,
Bluetooth, physical IrDA, a verified firmware edition, or a downloaded
item. No public app integration and no transfer unlock. No outside ROM,
save, artwork, or bytes accepted.

The archived Paramix T18 original CPU, SoC and UART `T18_LINK` functions
are compiled unchanged from the existing pinned corresponding-source
archive SHA-256
`c917a5f6b0e83d189974dbe25f7e5f1059cd9a37f11d7768fe2c160752c25f4b`.
The dedicated generated C fixture includes the SoC source to get native
TX shift deadline and pending FIFO observations. It enables the original
archived toy UART route, **not** the optional app radio. Two independent
`tg18_t`, ARM7 CPU, generated ROM and SRAM lanes live in one isolated
module; the platform's original global SRAM/flash pointers are switched
between lanes, never run concurrently. Internal flash program/erase
would flag a failure. The ROMs differ; even internally issued foreign
lane checkpoint rebuilds fail.

Each generated ARM7 program writes the native DMA-clear and interrupt
mask registers (the same keys touched by the native restore path),
then polls native button A at `0xC0000020`. A quiet checkpoint at the
800-cycle barrier predates both actual native A presses. Guest CPU sets
UART divisor100 and receive enable, then writes24 distinct bytes from
native CPU MMIO at `0xC0060000`, polling the native TX-room flag. The
original UART models 8000 master cycles per byte (96MHz master /12MHz
system, divisor100,10 bits). Host transfer never takes bytes before
native shift deadlines; it checks every generated native TX byte and
assigns eligibility at the next cycle after a common 400-cycle barrier.
Actual guest CPU polls the native RX-empty flag and stores received
bytes into guest SRAM at `0xf8000500`. The first 16 bytes exercise native
FIFO-depth behavior before the 24-byte transfer completes. Exact SRAM
compares against the opposite lane, not the host queue's own copy.

- Valid: both 24-byte native TX and RX streams, terminal cycle193600 and
  PC536872020 on both lanes, 482 barriers.
- Corruption: one designated first-lane byte bit flip at index11 arrives
  in opposite native SRAM; generated oracle rejects. Native cycles and
  exact terminal checkpoint remain reproducible; no guest acceptance claim.
- Truncation: final first-lane byte withheld; opposite native CPU remains
  waiting at PC536871996, actually receives23 instead of24. Bounded exit
  at cycle400816 after 1000 barriers; discard both.
- Cancellation: eight native outgoing bytes each at barrier161, but
  only two native received each at cycle65208; neither guest terminal,
  both quarantined, no incomplete session checkpoint admitted.

Both terminal valid/corrupt snapshots use full original S81T CPU/SoC,
128KiB SRAM and8MiB generated immutable flash; fresh native load then
byte-exact re-save compares all of it, plus the unchanged generated LCD
buffer (not a retail screen). Pre-transfer state restored independently
for both lanes and displaced terminal snapshots rechecked afterwards.
No stock flash writer, native Station protocol, exact physical IrDA
decoder, edition-specific stock receiver or menu witness yet.

Build compiler Zig0.15.2 from the PyPI ziglang distribution documented
in `pix-party-tamacube-candidate.md`; installed executable SHA-256
`2858dc89dbbfdd08cceda1b841e7fd0a793a1a67b49f150bc3d0d1de44ed7f51`.
No claim of official tarball binary parity. Generated WASM pin
`cbcb2a70a1abb607a5e62d664a9a12c879f8de9bda53c6f0bd34e2e5d0a4b495`.
Commands:

```sh
ZIG=/path/to/zig bash dev-harness/meets-generated-cpu-ir-build.sh /tmp/new.wasm
node --test dev-harness/meets-generated-cpu-ir.test.mjs
python -B dev-harness/meets-generated-cpu-ir-browser.py
```

Native desktop C executable 4/4; Node 5/5; Chromium desktop and Linux
WebKit each4/4 and four additional invalid-input refusals. Linux WebKit
is not physical iPhone Safari. The wrapper exposes only fixed synthetic
proof enums and counters; no arbitrary firmware/save/payload/address
injection. Stock Station acceptance needs a reviewed exact sender
capture + authorized disposable stock Fairy/Magic independently, actual
native menu observation and cold reload / rollback.
