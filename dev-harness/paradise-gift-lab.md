# My Lab → Paradise gift acceptance (private lab only)

Run software conformance with `node --test dev-harness/paradise-gift-lab.test.mjs`. This does **not** boot retail guests or verify a gift.

The runner needs two **independent disposable** UART-enabled guests from the authorized isolated lab build. It accepts already-booted guest handles and uses only `tick`, `wire_clear`, `wire_take`, and `wire_rx` for the cable. The shipped `pkg/pocketpet_wasm.js` and `my-lab/native/pocketpet_wasm.js` wrappers lack these exports. `labs/paradise-browser-link/overlay/net-worker.mjs` and `net-wire.mjs` reference a separately supplied UART-enabled BrowserCore; the archived `uart.rs` paired peripheral diagnostic tests the genuine underlying FIFO but is not a retail guest. Do not substitute the standard site wrappers or a synthetic endpoint for the required isolated build.

For each exact supported edition/revision, use locally authorized disposable My Lab and Paradise firmware/save state. Pass one canonical edition label from `PARADISE_GIFT_EDITIONS` plus an exact revision and separate local firmware SHA-256 digests. The local `identify` callback must obtain those identities from the corresponding disposable inputs (not from a filename or dropdown). Record the independent review separately. No ROM, key, save, UART bytes, or private data should leave the local lab. Do not infer edition compatibility from file names or count a previous test of one edition toward another.

Call `exerciseParadiseGift` with the two local handles. `prove(receiver,phase)` navigates the **native** Download List and records the count and color by visual observation; take human-reviewed evidence locally. `continueGift({lab,paradise,step})` uses the two real guests' normal UI controls to prepare send/receive, selects the red Homemade Bonnet, then runs bounded synchronous batches with `step(1…1000)` and checks each native LCD between batches; each round advances exactly 1,000 emulated microseconds (not CPU cycles). Suspend both regular game loops during the cable session. `reopenReceiver` uses the isolated receiver's native save/reload path to reopen a **new** disposable instance, with no backup overwrite or replay clock. `snapshotBaseline` retains a disposable checkpoint with its exact digest both before the transfer and after reopen. `restoreBaseline` must recover the first checkpoint into another fresh guest and retain the exact displaced post-gift save; the native list must once more show zero matching gifts. Use a caller-owned abort signal; canceled runs are discarded. `dispose` always releases the disposable sessions. If any guest rejects data, never retry the live game or reuse a partially transferred recipient.

Pass locally only after no pre-existing matching item, both sides complete their normal dialogs, exactly one red Homemade Bonnet is in the recipient's native list, and exactly one remains after a fresh native reload, and none after a separate rollback from the exact baseline with displaced-save retention. A trusted independent reviewer must verify the edition and evidence; the runner itself always reports `guestVerified:false` and `unlocks:false`. This is the gift path only: it supplies no playdate, food, Neon/Lab Invite, other item, or full release proof.


## Exact private runtime now available
The owner-only Link Room software build at revision `f3dc560e28255e9424ec93182e390969e4d623f7` supplies the actual UART-enabled BrowserCore wrapper and WASM. It stays in the owner's private source workspace. Nothing is copied to this checkout. Set `PARADISE_LINK_ROOM_DIST` to the authorized Link Room `dist` directory and run:

```sh
node --test dev-harness/paradise-gift-runtime.test.mjs dev-harness/paradise-gift-lab.test.mjs
```

The runtime test checks the exact wrapper and WASM SHA-256 identities before executing either, verifies the raw + wrapper UART ABI, constructs one **unloaded** native BrowserCore, confirms attach is refused while unloaded, and frees it. The test never loads firmware, prepares keys, or acknowledges the app's gift gate. The gold acceptance runner receives the two already-booted independent guests from the owner's legitimate local lab flow; do not improvise a new loader or attempt to bypass authorization.

The public corresponding archives' `web.rs` wrappers still do not export `wire_clear`, `wire_take`, or `wire_rx`. A public source rebuild is not a substitute for the exact isolated build. The remaining blocker is authorized disposable stock My Lab + Paradise per edition/revision, exact fixture identities and actual native gift/reload/rollback observations. Software ABI availability does not validate those fixtures.

### Independent actual generated My Lab source and Paradise CPU pairing

The separate `mylab-native-generated-cpu.wasm` has SHA-256
`b559436c06c30e991ccae9f4a7db5886907a836830259b0355e38042d0033be8`.
It compiles the corresponding My Lab Capybara source archive (SHA
`50ea56d7d9a68f7037b827745fed2a2b4284a0762777c0f5d6c65d4b21b96e63`)
with the fixed generated-only Rust diagnostic, not the ordinary web
wrapper. The code loads a raw generated Cortex-M program through the
normal raw loader (no stock header, no key, no identifying markers,
no stock loader bypass). It uses the very same native My Lab peripheral
configuration described in the archived native web loader: true
160×128 native Lab panel, periodic GPIO, native AES observation and PWM
configuration. None of the AES/key operations are exercised. The compiled
ABI exposes only the dedicated fixed generated CPU, bounded UART,
native panel and generated checkpoint helpers; it has zero imports
and no caller ROM/input route beyond generated UART diagnostics. The
separate other guest uses the unchanged exact full Paradise runtime
pin c947067e…/2edb0066…, actual 128×128 panel.

Rebuild `bash dev-harness/mylab-native-generated-cpu-build.sh /tmp/diag.wasm`
using official Rust 1.100.1, Cargo 1.100.1, wasm32-unknown-unknown std and
the checked-in generated Cargo.lock. Only the chrono dependency's JS
wasmbind feature is disabled for this zero-host-import diagnostic;
native Capybara source remains unmodified. The build is offline with
pre-fetched Cargo dependencies, strip and path remapping. Two builds
match exactly. Official Rust distribution manifest dated 2026-11-27
component hashes checked:
- Rustc x86_64 Linux: e8e8f0a79da23a7526aea34f2da59e96ea8f51e4ef5e5a3831f71f41e63a495e
- Cargo x86_64 Linux: f0a81f7ea2e3238e85fadb3b9f5bc03111ed368697a04dd350567f6ed836d638
- Host std: 27c6ff8ce7d6a968dc98c74e0c214a92a1e7b61d7c2b027189040bc649a4bdc1
- Wasm std: 8021de8ffd8f11cd1f745fc9ea3cb3f48f6f4de453684aea7fd6e6d75c37a1f1

The two actual generated Cortex-M CPUs each transmit 24 fixed bytes in
two 12-byte bursts through their own genuine UART registers and
receive opposite bytes through RBR into native SRAM. After 13 equal
requested 50µs slices both native PCs are520; Paradise cycles62408,
My Lab62400 (max native instruction overshoot8, explicit ceiling64).
Native My Lab FIFO/host queues empty, 24 offered/24 drained, actual
SRAM copy exactly matches all opposite bytes, native drop/overflow zero.
Paradise's native telemetry records 24 consumed and no loss or session
epoch changes. Each own native serialized snapshot/LCD/PC/cycles is
exact in fresh instances, rollback and retained displaced state. Native
My Lab restore **only** admits byte-for-byte internally generated
baseline or exact native replay terminal before parsing/applying
anything; the fixed replay uses actual native CPU/UART schedule
rather than arbitrary PRAM/SRAM. Five same-layout mutations of PRAM,
SRAM, PC, counters and panel VRAM refuse and leave baseline unchanged.
Pending cancel detaches both at cycles9600/9600, designated corruption
reaches actual My Lab SRAM but refuses its checkpoint, truncated link
times out at 90 slices and restores both exact baselines. All generated
diagnostics only.

Tests: `PARADISE_FULL_CANDIDATE=/absolute/candidate node --test dev-harness/mylab-native-generated-cpu.test.mjs`
(6 tests); similarly run
`python -B dev-harness/mylab-native-generated-cpu-browser.py`:
actual desktop Chromium/Linux WebKit each four native exchange cases
plus five pre-restore mutation failures. This proves separate native
CPU interoperability and fixed generated snapshot behavior, not a
retail gift, game menu, item, My Lab APPDATA, Neon-only flow or iPhone
test. Original authorized stock My Lab and matching Paradise revisions,
their real native connection menu/transaction, known-good captures,
native result and stock cold/reload rollback remain required. No stock
loader or public game code modified, no proprietary ROM/data/key
bundled or exported; all 22 transfer gates remain locked.

The separate `mylab-native-generated-cold-browser.py` runs the actual
native generated My Lab/Paradise exchange, writes only the fixed Lab
checkpoint pair into a dedicated disposable browser profile IndexedDB,
closes the browser context and reopens it. Rust native replay oracle
restores exact terminal checkpoint SHA
`9b2bc5fd0a7d6bd11ab61104533f4ddd8f2c0ce12360da9e1252a21fd4b270fa`
with actual 24-byte native SRAM, cycles62400 and PC520. Corrupted bytes
and wrong phase reject. A separate local DB transaction retains that
terminal as displaced and sets baseline active; after a second true
browser context close and reopen, oracle restores baseline SHA
`545189d0d8aed2df3ce8c73a7ba4f258f789c191ce91b7372990de788a3cc1ed`
with zero SRAM, cycles0 and PC128. The displaced terminal independently
restores identically; native LCD SHA is exact for each (same generated
blank display, not actual guest menu). Both actual Chromium and Linux
WebKit pass. This is a generated native cold state diagnostic and not
stock My Lab APPDATA persistence or retail acceptance. The Node suite
now includes the same exact cold oracle admission (7 tests).
