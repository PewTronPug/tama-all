# Generated native Smart removable card -> internal NOR diagnostic

**SYNTHETIC TEST ONLY.** No stock Smart firmware, real TamaSma card
dump, ownership/use-limit operations, active-pet safety, stock menu,
Station drop, retail DLC install or public game integration. All stock
gates remain locked. This tests genuine original card bus and genuine
original internal NOR controller in an isolated fixed generated CPU.

Mode10 candidate `smart-card-native-nor-generated.wasm` SHA-256:
`edce2ce8a371ff0827bcc720cd86f347a594311864cd2414c981df3c04893950`.
Original distributed Smart source archive SHA-256:
`fbff4ebba34bc8f096e1812c2506f17e839f52eb5ad63eacc1179951e0c3eaa1`.
Mode10 compiles the original u'nSP, RTC, card SPI and internal NOR
controller using the existing isolated generated sidecar. It adds
the existing diagnostic read-only card guard (03/13/05/9f only,
FIFO overflow rejects) only in this separate compiled mode, plus
fixed generated instructions and fixed synthetic media. No new
production core or stock writer. Compiler Zig0.15.2 from the same
documented PyPI distribution (installed executable SHA
`2858dc89dbbfdd08cceda1b841e7fd0a793a1a67b49f150bc3d0d1de44ed7f51`).
Rebuilt candidate twice byte-identical, no claim of physical SPI
vendor timing or official compiler tarball parity.

## Actual native CPU and card bus

Native guest deasserts real CS at0x7871 and waits on original Home
key at0x7868. Quiet initial paired native RTC/SST2 and16MiB
NOR captured at cycle12023. Only fixed generated 128KiB medium
can mount once; stale revision, occupied, premature eject, active
mounted snapshot and repeated approval are denied. This new
record is deliberately not a genuine TamaSma card header or data.
It spans the original native 4KiB page boundary (0xff8..0x1007).

The native CPU reads original JEDEC (C8 40 17), then reads the
16-byte record **twice** via 03 and13 native SPI commands. Every
byte is transmitted through the original TX0x7942, FIFO count
0x7943 and RX0x7944; each pass stores the actual reply in separate
native SRAM. Actual card reads32, writes0. CPU itself derives
the additive checksum1243 from received bytes and reconstructs
the transmitted1243; both entirely received records are then
independently compared to immutable fixed generated constants.
Native validation marker161 at cycle24053. All16MiB internal
NOR unchanged, and no second Home approval is accepted with card
mounted. Native input release and clean ejection occur at36076,
original generated media byte-exact unchanged before eject and
wiped after eject. Remount remains forbidden.

## Actual native independent NOR controller

After clean ejection, explicit second Home press runs the actual
native internal NOR command/address/program registers
0x7b41/0x7b43/0x7b44/0x7b45, not the removable card SPI controller.
Generated scratch physical offset0x6000, original direct mapped
word readback at0xc000. Each byte originates from the actual card
receive SRAM, not the immutable reference. The CPU clears WEL/
program phase when each group of eight ends. At an explicit
native release/repress Home boundary, cycle60005, first eight
native NOR changes and first four actual mapped readback words
are exact, remainder still untouched. Third Home approval
programs the second independent group. Final release at cycle84008
marker162, original native NOR revision delta16, all16 mapped
native readback bytes exact
SHA `98830183bcd52792de7892b8fefa32fc2495373f296e1181244dfcc4a374f975`.
The entire16MiB NOR compares byte-for-byte with pre-transfer NOR
except exactly16 scratch bytes. This is original native mutable
NOR, not a card modification and not a Color-core live-overlay
assertion. No original game save region is supplied or targeted.

The archived NOR model changes flash immediately on the modeled
program writes; no real WIP/busy physical timing is alleged.
Native diagnostic rejects active program/WEL and unreleased
controls for save capture. Native generated LCD buffer has not
presented a picture (`lcdCompared:false`); no visual retail
screen or menu acceptance is claimed.

## Independent native negative cases

- Corrupt record: actual native checksum1371 vs transmitted1243
  rejects marker225, zero internal NOR and zero card writes.
- Recomputed checksum body corrupt: actual native1371/1371 but
  exact byte guard rejects marker227 before any internal NOR.
- Shifted second native read only (the test program reads one byte
  later using real four-byte-address13 SPI): first valid record
  and actual checksum1243/1243, second shifted received record SHA
  `fdfd0ed6ae6f0fd3c3ebeae7c19f5bf32c8c4d195084b7fb99a387d0118f5bff`,
  actual native byte guard rejects marker227, no NOR writes.
- Partial selected card command/FIFO: ejection and native
  checkpoint refuse, actual original card unchanged.
- Generated native card WREN attempt: original isolated read-only
  guard quarantines before any card write and refuses eject/
  checkpoint; no usage/ownership operations.
- Cancel after validated clean eject but before second Home approval:
  full NOR unchanged.
- Cancel at halfway released Home boundary: eight actual changed
  bytes and exact first four mapped readback words. Incomplete
  guest discarded, exact pre-transfer paired state restored.
- Cancel during active native NOR phase3, at cycle48076:
  actual NOR revision+8 but original program and WEL active;
  native checkpoint refused. No direct partial array read or
  bypass, discard generated guest and restore exact baseline.

## Native and cold restoration

Fresh independent native RTC/SST2/full NOR recapture exact, no
card mounted, no post-restore mount, repeat restore or controls.
No raw external NOR loader exists. Native terminal fresh boot
constructs only the exact internally generated immutable bank
with the validated expected scratch record; native actual observed
terminal NOR is first independently compared to that complete
bank. The paired actual native RTC is restored, then full
recapture compares original actual terminal CPU/RTC and NOR.
Baseline uses its own exact generated image. No stock or
arbitrary media/firmware/checkpoint accepted.

Cold browser fixture stores only the positive exact generated
native baseline/displaced RTC and full16MiB NOR in an isolated
temporary local-origin IndexedDB database. Closes browser,
relaunches its temporary profile, independently reexecutes entire
generated native proof, compares both supplied RTC/NOR byte arrays
for exact equality before fresh native restore. Altered NOR and
swapped RTC refused. Exact cold SHA-256 pairs:
- Baseline RTC:
  `523f6b733277935e6ed8101d6dbd8f5018baeaf1139b58a313320ae52e6a5a01`.
- Baseline NOR:
  `6e111211c896c161881ee0b31749a5ad4032f8aa048477df5f844176e804248c`.
- Displaced RTC:
  `63bc26052bdf8960c6521d4cb34fa8b61180a94102f8b806d0e55fc6ac941b0b`.
- Displaced NOR:
  `be8528ec1be4368fdfa8997659e3281bfec0da73e61b97201ad548dde01c4eae`.

Commands:
```sh
SMART_GENERATED_TEST=10 ZIG=/path/to/zig bash dev-harness/smart-card-browser-build.sh /tmp/new.wasm
node --test dev-harness/smart-generated-card-nor.test.mjs dev-harness/smart-generated-cpu-card.test.mjs dev-harness/smart-generated-mutable-cpu.test.mjs
python -B dev-harness/smart-generated-card-nor-browser.py
```

This generated transfer uses only 128KiB medium. Other actual native
read-only capacity tests remain separate, not proof of retail Smart
card compatibility. Exact authorized original stock firmware and
card/capture, actual native menu receipt, lawful active-pet/card
replacement and post-reload proof still required. Smart Station
event transport remains independent and unverified. Linux WebKit is
not physical iPhone Safari. No stock lock cleared.

Final runs: Node20/20 (11 new +9 previous native Smart card
regressions); actual desktop Chromium and Linux WebKit each9/9,
plus one true browser process-cold paired check and two
corrupted/swapped snapshot refusals per engine. Rebuilt mode10
twice exact SHA above. Independently rebuilt existing mode7
stock read-only SHA `cf7ccb6ba08061e0e500fafea40c8473c099f8fcceb21e9076202ed78c965d66`
and existing mode9 generated mutable card SHA
`290ab5eea21a84793f8c97f7541eb0e3024c49cd942f9c880c9d93f6f451887f`
and compared byte-identical against their unchanged prior binaries.
