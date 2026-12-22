# Native original Tama-Go figure -> I2C EEPROM generated diagnostic

**SYNTHETIC TEST ONLY.** No stock firmware, retail Gotchi Figure
dump/product identity, actual item/shop/menu, figure persistence from
a game, physical accessory or public deployment. All stock gates held.

New isolated generated-only mode2 original T7 candidate
`t7-figure-eeprom-generated.wasm` SHA-256
`89321e81e0d71da03485844b3ed859bc5931bcbd00f2db1675a3b9149938dcc8`.
Source pinned corresponding-source archive SHA-256
`c917a5f6b0e83d189974dbe25f7e5f1059cd9a37f11d7768fe2c160752c25f4b`.
The original T7 source contains native figure SPI, button and
EEPROM I2C state machine. Generated candidate includes fixed
generated 655,360-byte ROM and fixed8KiB figure media internally.
Exported ABI has only generated controls/capture; no raw firmware
or figure intake. Three separate native figure slot signals
1/2/3 are independently exercised, not actual retail product IDs.

## Actual original native CPU path

The original 6502 CPU sets up card-select PortB and native PortA
presence power. At the initial500µs slice it polls actual slot
signal, baseline PC49179, native T7P1 battery pages absent/zero.
It checks the expected native slot signal32/64/96 (original
native type1/2/3); powers slot on and uses native 0x03 SPI
24-bit address command at0x000ff8, reading each of sixteen
actual figure bytes via original receive register0x30b6.
The native record crosses the original figure 4KiB boundary.
CPU derives modulo-256 additive checksum9/10/11 by type, checks
against transmitted byte, then compares the complete fixed
generated record in received native WRAM. Native marker161,
PC49683 after a 2000µs guest slice. Original native figure media
compares byte-exact unchanged, CPU powers it off and deasserts
CS, native slot eject succeeds only at a quiet valid revision.
No native EEPROM change before explicit native B approval.

Native B enters the actual original EEPROM via CPU bit-banging
PortB direction0x3015 and data0x3016 (bit2 power, bit1 clock,
bit0 data). The CPU generates actual I²C START, native A0 write
command, two-byte address, and bitwise data from actual received
WRAM, releases data for actual native EEPROM ACK and checks it.
First eight bytes write at generated scratch0x1f8; actual STOP
and power down, marker177, native dirty page mask2. Safe native
capture flushes original EEPROM page and observes actual battery
mask2, exact8 bytes and all remaining battery bytes still zero.
Then native C resumes second eight bytes at0x200. A0 address set
and repeated START A1 read generate actual sequential native
EEPROM readback across both pages into separate guest WRAM, not a
host reference or battery copy. Original CPU checks **26 actual
command/address/write ACKs**; after native STOP/power down,
actual dirty page mask4. Safe native flush yields persistent
native battery page mask6, exact16 bytes at0x1f8 and absolutely
all other native EEPROM bytes untouched, native readback16
bytes identical. Native marker162, final PC50579. Both write
phases use5000µs guest slices plus100µs released-control slice;
absolute CPU cycle count is not exported. Actual readback hashes:
- Type1: `c5a9bf27d2d622d90b96ad95ef6c86e7a18d4fe361761abb5df1389a9d86b22c`
- Type2: `ede3452e0e9bc68ff2f445080d8bd3a2ea58c6f1c29f2dc2d523b68cd70cc11e`
- Type3: `607187c83f6cd63f820cdbd40151c816cbdd3f95661f65dae41179b511ce4392`

## Real native quiet flush boundary

Existing native T7 slice checkpoint requires clean EEPROM dirty
mask before capture while `pp_web_t7_battery` normally flushes
after slice capture; therefore a freshly written EEPROM cannot
use that existing quiet capture until original persistence flush.
Mode2 adds an isolated generated-only adapter, with no changes
to prior production/native stock diagnostic modes. It verifies
original guest initialized, loaded ROM, input released, saved
debt range, native SPI and IR quiet, figure power off, effective
EEPROM PortB power/clock/data all low, sound state valid, actual
EEPROM state disabled/output1/last clock and data0/cursor in
range, before calling the original EEPROM flush. Dirty must
then be zero. Only after that can existing native T7 slice and
battery capture run. This is original modeled native EEPROM
save persistence, not injected host EEPROM byte writes or a
change to real EEPROM timing, write latency or page wrap.

Negative variants independently for every type:
- Actual corrupted body produces incorrect native checksum and
  marker225; zero EEPROM writes.
- Recomputed checksum corrupted body passes native checksum
  but fails native exact record compare, marker227, zero writes.
- Wrong actual slot type produces different real native PortA
  ID and marker226 before SPI record read or EEPROM.
- Native incomplete figure SPI command leaves unread FIFO/
  powered slot; actual original native slot ejection and
  checkpoint refuse; discard guest.
- Cancel after validated slot eject, before native B: no
  EEPROM writes, checkpoint and displaced retention exact.
- Cancel halfway after real8-byte write/STOP: native battery
  page mask2, 11 actual ACKs. Discard isolated partial state
  and restore original empty baseline exactly.
- Cancel before EEPROM STOP: actual native state4 (WRITE),
  dirty mask2, native safe flush/checkpoint refuses; dirty mask
  remains2 and prior persisted battery buffer unchanged. Discard
  instance without native release that might flush active state.

Native restoration checks full exact original T7P1 (6532 bytes,
battery4098 + native slice2398 +36-byte envelope) and unchanged
native LCD buffer, fresh state and original baseline rollback
with independently retained displaced result. No visual retail
menu acceptance. Generated restored instance refuses remount,
repeat restore, controls and execution.

True cold test stores only exact positive native generated
baseline/displaced T7P1 pairs in isolated temporary local-origin
IndexedDB, closes browser process, reopens and recomputes the
entire native proof independently before exact byte equality
allows native restore. Corrupted, swapped and mixed-type
snapshots reject. Exact cold SHA-256 baseline/displaced:
- Type1 `3da85e1d38473bfee6ab0dc76aa4a930653703af50e7130eb4f7e5b0e4890fb2`
  / `bbc5c90716f49f0222a797cbc6429c088409d99d1aa3fb0a2ca2ef3cb68071ba`.
- Type2 `07ca7e566ed6f66b211145a17ad0974c11e964b197ada15ad6ff1f10fea30550`
  / `198da293a4c5fe62343e889f844a5512938b9b52f328c8c8164a93808b1ff2e3`.
- Type3 `20eda578dcf8f4c499cce314b3a580aa27f6c96e1c1598f8d7ff472ce12568bc`
  / `f88c209d99edc89903a7463b946c1fee8a47ede897cb2e6a8c33ed5eb4c27e53`.

```sh
T7_FIGURE_GENERATED_TEST=2 ZIG=/path/to/zig bash dev-harness/t7-figure-browser-build.sh /tmp/new.wasm
node --test dev-harness/t7-generated-figure-eeprom.test.mjs dev-harness/t7-figure-generated-cpu.test.mjs dev-harness/t7-figure-browser-runtime.test.mjs
python -B dev-harness/t7-generated-figure-eeprom-browser.py
```

Exact independent authorized original Tama-Go stock firmware, real
figure and compatible physical capture plus actual native retail
menu/state, cold persistence and rollback remain mandatory.
Chromium desktop/Linux WebKit are not physical iPhone Safari.

Final run: Node36/36 (28 new +8 preceding native figure
regressions). Actual desktop Chromium and Linux WebKit each24/24,
plus three separate true process-cold native pair checks and seven
corrupted/swapped/mixed-type refusals per engine. Mode2 rebuilt
twice byte-identical using Zig0.15.2 (PyPI compiler installed
executable SHA
`2858dc89dbbfdd08cceda1b841e7fd0a793a1a67b49f150bc3d0d1de44ed7f51`).
Mode0 unchanged rebuilt exact
`be3e56a6d62e9ef2ce11825091b41b03e2c476822684e761c831079bfd158d2e`.
Mode1 rebuilt SHA
`1c6b151d64e3d56894127709f59ebca000e3ca0d24f309b5ab593d188f4036c1`
matched an independent rebuild using the **prior** unmodified build
script byte-for-byte, but the checked-in older mode1 artifact
(`a64e859a4ad7c278d42885f989471bbae23ba1ea8ae9c74b4cc2be59b17fc955`)
does not reproduce with this compiler/toolchain. The older artifact
was not modified; no claim of byte-identical mode1 vs its committed
binary. Existing mode0 and runtime regression tests remain green.
