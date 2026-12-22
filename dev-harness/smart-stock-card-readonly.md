# Smart authorized isolated native read-only original-card operator
**STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED.** The separate source-pinned Smart mode5 build preserves the original guest CPU, internal NOR and removable card SPI bus. User locally selects an authorized original 16 MiB firmware, one original 128 KiB / 1 MiB / 2 MiB media image and a bounded independently reviewed capture/reference file with expected SHA-256 and declared revision/edition. The digest binds bytes but does not establish provenance or prove an actual capture. Original card header is verified exactly, not modified. Local native guest is fresh and disposable; no normal pet/save/key database is opened and no occupied-slot replacement is available.

Original native slot registration accepts only an initially quiet empty slot. Real native LCD and four touch zones/home controls allow operator navigation, without force-select or register injection in stock mode. A paired native RTC/NOR baseline is hashed while quiet with released controls; actual guest tick/input invalidates it before mount, native cycle/NOR revision recheck at mount. Mount once, read-only, no reinsertion. Exact archived SPI read/status/ID commands 03/13/05/9f permitted; any other command (including write-enable, program/erase, unsupported command) or queue overflow permanently quarantines disposable guest, no card bytes or usage state modified and no claim of success. Native NOR state remains separate; capture hashes only while detached and quiet. A clean ejection gives optional post-read native RTC/NOR/LCD hashes and observed read count. The operator cannot install DLC, alter/restore a card usage limit, perform active-pet replacement, or prove cold reload/rollback. The exact stock guest/card/capture, independent D2 native-menu proof, persistence and lawful original card write-through semantics remain necessary. Station drop remains independent and locked.

Mode5 pin 0df8bab1f56883479b13108cab8e985a9657afa5cc93912fc07dee8f5a774f7f and generated-only mode6 probe pin 18278b484e258d4c7e3d1ca3ea996d90e4550d380132ad8b6ae698c120ec3f8d each reproduced twice. Mode0 and mode4 rebuild unchanged. Native mode6 generated fixture exercises all three geometries, genuine original read commands/ID, one mount/eject, read-only write-enable and queue-overflow quarantine, no NOR or card data writes. Actual operator negative generated firmware/card identity mismatch / unquiet CS blocks baseline/mount in cloud engines. No stock run or transfer lock cleared.

## Detached paired native rollback (mode7 / mode8)
Mode7 replaces the prior private mode5 stock operator binary; mode5 and mode6 source paths remain reproducible. New stock pin `cf7ccb6ba08061e0e500fafea40c8473c099f8fcceb21e9076202ed78c965d66`, generated-only mode8 pin `30cc7ffbbfeb9b60324cc888713c8a050eef6225b0e48f498426ebf07af27556`; both rebuilt twice byte-identically. Stock ABI adds only a fresh detached once-only native RTC restore, permanently forbids any subsequent card mount in that restored guest, and still refuses native card writes or FIFO overflow. No raw snapshot upload route is exposed. Baseline, post-read and displaced pair bytes stay inside the disposable JS session, never the player database, network or receipt. Full NOR and native RTC snapshots are taken only with released input and quiet detached buses. Before swapping to an isolated rollback candidate, independently instantiate and restore both the displaced current state and the baseline, comparing exact RTC and full NOR hashes and native cycles. Undo recovers displaced state only while the baseline remains untouched; starting input or advancing the guest revokes undo. Each restore is one-time, no card remount, and discarded guest/temporary buffers are zeroed. This is **fresh native instance** rollback, not retail cold browser persistence or DLC install.

The mode8 generated-only probe uses actual archived original card read/eject handlers with fixed generated card/firmware. It advances native CPU 12,003 cycles after ejection, compares different RTC state with identical full 16 MiB NOR, and restores independently to baseline, post-read and displaced state, all byte-exact with remount/repeated restore refused. Actual Chromium/Linux WebKit generated operator check works online and first offline; wrong digest and unquiet stock candidate still reject. No stock firmware, actual card menu, physical card acceptance, normal guest save or transfer lock has been verified. Real authorized original firmware/card/capture, actual native DLC success and reload/rollback are still required.

## Actual generated u'nSP CPU SPI multi-command read (mode7)

`proveGeneratedSmartCpuCard({binary,geometry,fault})` runs fixed generated
u'nSP machine instructions on the **existing** pinned read-only
(cf7ccb6b…) candidate. No caller firmware/media, real usage limit or card
write operation is accepted. The CPU itself deasserts native CS at 0x7871,
waits on the original Home button at 0x7868, and takes a quiet native
RTC/NOR baseline at 12,023 cycles. A fixed generated card is mounted only
after the stale-revision and occupied-slot checks; mount remains once
only.

After explicit Home input, guest CPU writes SPI bytes at 0x7942, polls
native FIFO count at 0x7943 and reads at 0x7944. It independently exercises
JEDEC 0x9F, status 0x05, three-byte-address 0x03 and four-byte-address
0x13 read commands, the latter crossing a 4 KiB media page. Each of the
128 KiB, 1 MiB and 2 MiB generated geometries returns its actual JEDEC
capacity byte (17/20/21), 16 exact generated card data bytes and zero
write count. Twenty actual CPU reply words are saved to guest A0RAM.
After CS high/released controls, stale eject is refused then quiet eject
succeeds at 36,023 cycles. Full native RTC and all 16 MiB internal NOR
are compared byte-for-byte across independently restored terminal and
baseline; rollback preserves the displaced terminal and remount stays
forbidden. The short generated guest does not present an LCD frame
(`web_frame` unavailable); no pixel equality is claimed.

The actual CPU's generated forbidden 0x06 write-enable is quarantined
before changing card state. A separate generated partial command leaves
native CS and FIFO pending; ejection and checkpoint are refused,
then a fresh native baseline restores exactly. No active-pet dependency,
retail menu, real card installation or stock acceptance is established.

```sh
node --test dev-harness/smart-generated-cpu-card.test.mjs
CHROMIUM_RUN=/path/to/chrome-headless-shell timeout 150 python -B dev-harness/smart-generated-cpu-card-browser.py
```

## Separate actual generated mutable Smart CPU action

The stock read-only native candidate remains unchanged and always rejects
WREN/program/erase. `smart-card-native-cpu-mutable-generated.wasm`
(SHA-256 `290ab5eea21a84793f8c97f7541eb0e3024c49cd942f9c880c9d93f6f451887f`)
is a new separate generated-only compiled mode, fixed u’nSP instruction
words and a fixed volatile blank 128 KiB card (generated marker 0x7a).
No arbitrary ROM/media input, direct host SPI bytes, stock header,
keys/usage/ownership commands or active-pet/DLC replacement is exposed.
Build with same pinned Smart archive, Zig 0.15.2 and
`SMART_GENERATED_TEST=9 ZIG=/path/to/zig bash dev-harness/smart-card-browser-build.sh /tmp/smart-mut.wasm`.
Two builds using the documented Zig 0.15.2 PyPI compiler matched exactly.
The native card bus source is unchanged in this mode, and models WEL only,
**no WIP/busy timing**. The archived program operation is linear across
addresses; this is not proof of authentic physical card page geometry.

Actual native CPU waits on the real Home input after raising CS at
0x7871. It writes original native SIO TX 0x7942, polls actual FIFO count
0x7943 and reads RX 0x7944. It reads original blank bytes across 4 KiB,
attempts program without WEL (native model ignores it), reads WEL2,
programs with 3-byte address 0x02 to 0x0fff/0x1000, reprograms using
4-byte address 0x12 to verify only bit-clearing and reads via 0x13, erases
exact first sector via 0x20, checks final adjacent-sector byte and
first-sector marker erased. Native SRAM has 15 exact response words
`0,255,255,255,255,2,0,60,165,48,5,0,255,5,255` and native card
counters 11 reads and five writes. Full generated media is checked
byte-for-byte, erased bytes and adjacent sector only as expected. The
actual generated card is wiped after clean eject; independent fresh card
starts with original data, so this is **not retail-card persistence**.
The baseline/terminal native cycles are 12023/36027; exact fresh native
RTC/SST2 and all 16 MiB internal NOR, rollback/displaced retention hold.
Native frame export did not present a rendered LCD at these short
generated cuts (`lcdCompared:false`), no visual acceptance is alleged.
Native selected/FIFO partial cancellation rejects eject/checkpoint,
leaves generated medium and internal NOR unchanged, and restores
exact baseline. All restored guests refuse a fresh card mount.

`node --test dev-harness/smart-generated-mutable-cpu.test.mjs`: 3/3;
combined original generated CPU read-only and new mutable suite 9/9.
`python -B dev-harness/smart-generated-mutable-cpu-browser.py`: actual
desktop Chromium and Linux WebKit each 2/2. No stock install, card
identity/usage write, active-pet safety, station drop, retail timing or
native game acceptance changes. All 22 stock transfer gates stay locked.
