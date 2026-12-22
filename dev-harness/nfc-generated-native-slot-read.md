# Separate native 4U / 4U+ generated save-slot CPU read

**SYNTHETIC TEST ONLY — no stock writer, no optical/NFC acceptance, no
model/transfer gate lift.** Source reference: [Tamacube GPL-3.0 DLC UI
implementation, commit 051a652308737c4a21d20c64f2577df758bd77bb](https://github.com/maragotchi/tamacube/blob/051a652308737c4a21d20c64f2577df758bd77bb/firmware/tama/src/app/dlc.cpp),
file SHA-256 30d911895e0ce83b83592893a47e8d5591f3782e38530187798bbd4d2c10dceb.
Its local DLC installer routes by header/ID, selects slots, writes
via the mapped ROM backing, and checks each planned part first. It
does not establish any stock fingerprint, native menu receipt or
rollback in Tama All; a write failure can occur after earlier parts
were copied. No upstream code incorporated or new firmware downloaded.
The source-only sparse checkout was used to inspect public facts.

For original 4U the published table lists meal store offset 0x5B0000,
0x800 bytes per slot, and snacks starting at 0x5C0000. The project
does NOT infer a retail 4U+ allowlist or shared checkpoint geometry
from that combined table: the separate fixed generated 4U+ lane uses
0x5C0000 only as synthetic scratch space. Distinct generated ROM
fingerprints, header IDs, type/flag tuples and exact native binary pins
are enforced. P's/iD L already have separate generated planner labs.
Upstream iD routing distinguishes games and destinations by byte 0x64
but does not identify a movie/play-specific store. That feature stays
locked pending its actual stock/capture evidence.

The tests boot the untouched shipped 4U and 4U+ WASM independently.
The fixed 96-byte synthetic header/checksum record has no item graphics,
stock ID, proprietary dump, or user save. For a disposable image the
existing per-model native legacy importer provides a golden native
save; generated exact 4UQ1/4UF4 vs CCP1 planners match it byte-for-byte,
including CRC, original immutable fingerprint and one 8 KiB committed
sector. The 96 record bytes stay within a clean erased slot; all remaining
sector bytes remain 0xFF and the original native CPU/RTC body is identical
before the generated A input. The actual CPU reads 96 bytes into A0RAM
via normal S1C33 memory instructions (not a host readback). It reaches
PC 33555030 and cycles 16200 on each lane. Baseline returns 0xFF×96,
changed native reader returns exact record; native original flash sector
unchanged by read. Fresh native restore exact LCD/state compares baseline
and displaced checkpoint. Corrupt native CRC, valid-CRC wrong model and
valid-CRC wrong digest refuse. Cross native binary/extra ROM/record input
reject before native boot. No arbitrary stock IO/transfer gates are exposed.

Run `node --test dev-harness/nfc-generated-native-slot-read.test.mjs`
and `python dev-harness/nfc-generated-native-slot-read-browser.py`.
The latter uses a fresh disposable persistent browser profile and
a separate generated test database for actual browser process cold
reopening; normal shelf/Kids storage never opened. Native results
and receipt tags do not establish a real retail guest menu operation.
The 4U and 4U+ Touch Card gates still require independent authorized
stock versions, actual accepted native menu/content and cold reload/
rollback proof. No public deployment.

## Actual native NOR program follow-on
Second generated ROM differs from planner fixture. The CPU first copies its
fixed code and record into separate RAM regions. It executes the NOR program
routine from RAM (initial ROM-execution experiment correctly failed/was
discarded when the emulated flash became busy). Native AA/55/A0 byte
program and native busy-status reads write the 96 fixed record bytes
into one real native live-overlay sector; CPU readback is all 96 exact,
remaining 8KiB sector stays erased. Both actual cores reach RAM PC 4174
at 21600 native cycles. The independent native 4UF4 and CCP1 serializers
capture the live overlay, not a falsely claimed committed backing write.
Fresh restore reproduces full native checkpoint and LCD byte-for-byte,
and baseline rollback is unchanged. A separate generated guest is
canceled after exactly 3 native-programmed bytes at cycle6091; one
busy snapshot is refused, partial state is never exported and exact
baseline restoration passes. Node5/5 combined; actual Chromium and
Linux WebKit each 2/2 additional NOR cases. This is an actual native
flash peripheral diagnostic from generated RAM bytes; it does **not**
establish a stock NFC-to-item parser, actual menu, or a physical device.
Next: connect the already tested generated NFC CPU receive lane to its
own validated native NOR action, then use exact stock firmware and
independent native menu/reload/rollback proof; no retail gates change.
