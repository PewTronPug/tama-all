# Pix Party independent native candidate (private diagnostic)

The prior original-Pix DMA path is not reused. This candidate wraps the original Tamacube ARM/Thumb CPU and CAP peripheral. Corresponding GPL-3.0 source from upstream commit `051a652308737c4a21d20c64f2577df758bd77bb` is bundled in `vendor/tamacube-pix-pc-core-051a652.tar.gz` together with its original LICENSE and NOTICE. Source URL: https://github.com/maragotchi/tamacube (pin as above; use archive contents and attribution). No ROMs or player saves are included. Rebuild with `ZIG=/path/to/zig-0.15.2 ./dev-harness/build-pix-party-tamacube-candidate.sh stock /tmp/party-stock.wasm` (substitute `generated /tmp/party-generated.wasm` for the generated build). The build removes native-function shortcuts, idle shortcuts and host QR shortcuts; the stock build exposes no camera setter or scanner payload injection.

Open Dev Harness → Pix Party independent ARM camera observer. The generated-only binary cannot open stock input. Its generated Thumb program enables CAP (0x40025000), initiates capture at 0x40025118, and verifies an actual 64-byte YUYV write into guest RAM, separately from a null input which completes CAP with zeros. A null-sensor completion is **not** an optical scan or proof of photography. The generated sensor image is a test pattern, never a Tama Code.

Stock intake requires an authorized exact 8 MiB local fixture, reviewed revision label, matching user-provided full SHA-256 and upstream recognized Party program CRC 0x58dbbbd0 (flash 0x1000–0x20fff). The label and supplied digest alone are not stock acceptance. The stock binary can run native controls and LCD and observe CAP config, trigger, line and completion count, but always detaches the sensor. No stock fixture is bundled and no native QR menu/reward has been verified.

The native PXS1 stream is passed unchanged to the native CRC-checking loader. To compare a fresh instance against the saved one, a separate digest excludes only the stream CRC and reviewed host-only spans: boot mapping, five page-table pointer sets, flash dirty bookkeeping, RAM-page/flash-loaded tracking, lookup/flash/RAM callback counters and renderer scratch. The full flash digest and all exposed native observations must also match. Raw byte identity is reported separately. Rollback verifies both baseline and displaced state on separate newly instantiated native candidates before swapping; no browser persistence is claimed. All memory is discarded on closing the private session. The candidate never stores to application IndexedDB, requests camera consent, installs a QR, touches player RTC or unlocks any of the 22 paths. D2 must still identify the exact stock scan-state boundary, prove optical reward in native menus, cold browser reload, rollback, wrong edition and cancellation.

The bounded CAP trace records at most 2,048 native register-word address/read/write events and completion markers, using guest cycles from the ARM scheduler. It records no register values, pixels, RAM or arbitrary ports. Operator labels (idle, photography, QR menu, cancel) are specifically not guest-state confirmation. Trace windows must finish before checkpoint or rollback. Generated Thumb confirms five native writes (CAP control, destination, width, length, trigger) and a real completion event; stock still needs independently observed native menu and capture comparisons.
Generated trace control independently runs the same sensor exercise without tracing and requires canonical guest state/full flash equality. A separate native Thumb CAP register read loop saturates the bounded trace at 2,048 records and reports dropped events; excess events never change the guest capture path.

`observePartyOpticalWindows` (`pix-party-optical-windows.mjs`) runs matched
private native guests through idle, photography, exact candidate scan
screen, and cancel, requiring independently reviewed distinct LCD
fingerprints and exact capture-on/off state, flash, diagnostics and LCD
at each boundary. Each bounded plan uses ordinary button masks and native
ticks; capture overflow rejects the entire window. Reports counts and
ordered CAP-address topology contrasts only. Identical topology cannot
distinguish the modes; different topology still cannot prove optical
reception. No frame is injected. Stock operator must supply original
authorized Party firmware and independently obtained LCD evidence; no
such fixture is bundled. The focused Node test uses actual generated
Thumb CAP records and confirms that reusing the same six native events
does not distinguish the nominal windows.

The shared paired-window loop also runs four successive generated-only
null-sensor windows on independent ARM instances. All four cuts compare
native RGB565 frame, canonical state, full flash and diagnostics, with
one generated CAP completion followed by three quiet cuts. The alternate
generated read-loop fixture proves actual overflow refusal. A canceled
observation emits no receipt. The stock cancel cue may equal the original
idle LCD if separately driven by an ordinary return action. Photo and scan
cues must remain distinct. CAP topology ignores cycle timing; zero events
and equal topology are both ambiguous, not evidence of a scanner.

### Independent Party actual guest CPU capture and secondary RAM witness

A **separate** generated-only candidate `pix-party-tamacube-cpu-generated.wasm`
(SHA-256 `6f861a0f53fb8f05eb913a7de3b2e30b6d4ee5f0e2a793167ff23e6c45c3298d`)
extends the existing bounded CAP test. Original stock and earlier generated
WASM files are untouched. Build mode `cpu-generated` enables an additional
compile-time diagnostic guard; the two new native exports are absent from
both existing binaries and are not offered by the stock operator. Rebuild:
`ZIG=/path/to/zig dev-harness/build-pix-party-tamacube-candidate.sh cpu-generated /tmp/party-cpu-generated.wasm`.
For this diagnostic, the compiler was Zig 0.15.2 from the PyPI ziglang
0.15.2 manylinux wheel SHA-256
`806316453d1ede7174ed3fefb8e5348154629089c3bb5fe812dfd0e172fac130`;
its extracted zig executable SHA-256
`2858dc89dbbfdd08cceda1b841e7fd0a793a1a67b49f150bc3d0d1de44ed7f51`,
not a claim about the official Zig tar distribution. Both old pins remain
`74c799b1a597fba60beedf380e08d8a22a3106543a7ececdd96054f64f11992a`
(stock) and
`1a069d51ce11e22ab9b63fb783e0c0ae4f359ce425e507a86692a4405b4ae250`
(legacy generated).

The generated Thumb CPU arms real CAP registers, polls actual trigger
completion, copies all 64 words from actual CAP destination 0x30000000 to
disjoint RAM 0x30001000 with LDMIA/STMIA, and disables CAP. At cycle
1,280,000 CAP has seven lines and zero completed frames. The source
contains 224 correct sensor bytes; the CPU-copy destination remains at
initial zeros. Only at cycle 2,560,000 does completed capture count reach
one and both ranges contain all 256 YUYV bytes. Both ranges detect the
designated one-bit corruption. A null sensor records 256 zero bytes and
never claims optics. Clearing an attached sensor during the seven-line
pending capture does not enable checkpoint; native code rejects it until
discard/rebuild. Full native PXS1 comparison is canonical (reviewed
host-pointer/counter spans and CRC excluded), full flash and native
observations match, and native RGB565 LCD is byte-exact across fresh
baseline/terminal restoration, rollback and displaced recovery. Raw PXS1
byte identity is explicitly false in non-null sensor cases. No original
Pix CSC path, physical device, stock QR recognition, camera permission,
or retail acceptance occurs. Every lock remains held.

`node --test dev-harness/pix-party-generated-cpu-capture.test.mjs`: 5/5.
Legacy Party candidate/window regression: 8/8. Actual
`python -B dev-harness/pix-party-generated-cpu-capture-browser.py`:
Chromium and Linux WebKit each 4/4. Stock scanner/real item or invitation
acceptance still requires authorized matching stock firmware, native QR
menu identification, valid original optical input and independent native
receipt, cold reload and rollback proof.
