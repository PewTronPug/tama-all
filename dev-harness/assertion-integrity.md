# Generated native C assertion integrity correction

On Dec 21, independently inspecting the exact Zig 0.15.2 compiler output
revealed that optimized Zig C builds define NDEBUG by default even without
an explicit -DNDEBUG. With -O3, preprocessor output was NDEBUG=1 and
assert(x)=(void)0. Some prior browser C probe calls embedded the entire
operation in assert(...), so those earlier *assert-only* browser success
markers were insufficient evidence that the operation even ran.
They must not be treated as verified generated hardware results. Native
GCC C tests with active asserts, JS-driven actual WASM assertions, and
Rust assertion-based fixtures are separate evidence and not invalidated
by this specific compiler flag.

All six standalone C WASM probes (Color IR, 4U PN512, 4U+ PN512, Plus Color
GPIO, Smart card SPI, and Tama-Go figure SPI) now compile with -UNDEBUG
explicitly. Four additional browser test-only build families (Color IR
lifecycle, NFC family separate host probes, Plus GPIO, Smart modes, Tama-Go
lifecycle) do the same for their assertion-based probe variants. Test C
translation units reject NDEBUG at compile time. Prefix mapping normalizes
temporary path names in assert trap strings. The normal public/native
candidate builds and the separate JS-driven interactive probe binaries
keep their original flags/pins. Existing native source is used; no firmware
or retail media is bundled. The denied WASI shim admits only required
descriptor error functions; assertion/unreachable traps fail each runner.

The first active-assert supplemental rerun exposed real failures:
- Color IR lifecycle assumed the second byte after a clean reattachment
  retained a new 320-cycle wait. Original native cadence is retained:
  after the first byte and TX at cycle 640, a newly supplied byte appears
  on the next positive peripheral tick (641), not a fabricated 960
  deadline. Initial RX/TX still use 320 cycles, and unread RX at the exact
  21119/21120-cycle overrun remains quarantined.
- Tama-Go figure eject alone did not make a native T7P1 checkpoint safe:
  the same Port B CS writes also drive EEPROM pull-ups. The corrected
  probe proves capture still fails, then uses the original exposed
  Port B direction/data writes to power off the EEPROM/clock/data while
  keeping figure CS high. Only then does exact native checkpoint capture
  pass. No relaxation of the production native quiet gate.

The corrected active standalone fixtures and the separate generated Smart
read-only audit compile twice byte-identically. The eight active test-only
supplemental probe builds are hash-pinned and executed against original
native model behavior. The Smart read-only audit is separate: it accepts
no external media or firmware input, executes reviewed ordinary native
read/status/ID commands on generated media, rejects write-enable before
the underlying card state changes, permanently quarantines the test
instance, refuses checkpoint or reuse, and verifies internal NOR unchanged.
No use-limit reset, write-success simulation or stock card path is exposed.

The six exact active standalone runners and separate Smart read audit
were exercised through real cloud Chromium and Linux WebKit Dev Harness
routes. Their receipts remain SYNTHETIC TEST ONLY. No stock gameplay,
real device/optical/RF proof, or transfer authorization is obtained.
See assertion-integrity.test.mjs and assert-corrected-native-browser.py
for independent reruns; all builds and logs are kept separate from normal
user/player saves.
