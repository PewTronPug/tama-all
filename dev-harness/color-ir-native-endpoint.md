# Actual archived native endpoint for P's and iD L only

The standalone C test compiles the exact pinned original Color source with
`TC_IRLINK`, replacing only the external host callbacks that source
already expects. No core loop/loader, guest storage, device profiles,
published WASM, or wire protocol is modified. The new isolated
host endpoint provides bounded copied bytes, model-specific session
readiness, guest pacing and explicit teardown; with a narrowed scope
to a verified native receive action; only P’s requires native item state 1.

- **P's** uses the archived direct mode flag path. It requires an actual
  in-RAM mode reference established by independent physical/guest
  observation for each genuine supported firmware. The generated
  fixture's address is not a stock address and the adapter never
  writes it.
- **iD L** uses the archived indirect context-pointer path and original
  `ir_session` calculation. Its separate context is also generated in
  tests and needs capture-grounded evidence in any actual firmware.
- Original iD PN512 stub, Plus Color GPIO, 4U/4U+ and other model IDs
  are refused. No Deco Pierce or station feature is inferred.

The isolated host stays inactive until the native IR trigger is armed. P’s additionally requires its item-session flag. iD L does not: the original context is advisory and initial peer traffic must reach the armed iD L UART before the context transitions. The native test confirms one byte received while context remains zero. RX/TX buffers are copied and bounded; if
arming is lost with queued data it faults rather than assuming delivery,
and only releases TX after native byte-ready timing. It exposes no
power management or safe checkpoint restoration during link: failed
session discards the disposable guest. Test-only detach clears owned
host buffers and native host timing, not native guest IRQ/RX state.

The original archived `color_open` dispatches native model 1 for iD L and model 4 for P’s, and both use `tc_profile_idl` with the same physical device profile. The standalone C test deliberately builds that shared **generated** profile and exercises two host modes; it is not an independent firmware-identity test. The isolated browser ABI below carries the actual native constructor's immutable edition separately.

Run `bash dev-harness/color-ir-native-endpoint-test.sh` (GCC/UBSan);
the original timing checks and separate exact JPEG stock acceptance
contracts remain independent. ### Opt-in browser build (separate from shipped app)

`ZIG=/path/to/zig-0.15.2 bash dev-harness/color-ir-browser-build.sh /absolute/fixture.wasm` builds a full isolated original Color browser core with the new host callback ABI. Two separate builds were byte-identical at SHA-256 `789701336ac3b8f5a316fddbd11cb72f1f57e1f461652d1f633c0714b4454d89`; the candidate JS pins that hash before compilation. Reproducible source archive SHA is in the build script; the official Zig x86_64 Linux 0.15.2 release verifies against its published `02aa270f183da276e5b5920b1dac44a63f1a49e55050ebde3aecc9eb82f93239` tarball SHA. No production source or runtime changed.

The browser wrapper binds to the exact immutable original `color_open(12|13)` edition and measured local firmware digest. Attach does not accept a mutable model label. The runtime rejects crossed P’s mode flag/iD L context, unarmed RX, modified ABI bytes and foreign model. It only permits raw native checkpoint operations through separated quiet save/restore exports; any attached or discarded/faulted transaction cannot silently write a checkpoint. Fresh native tick/input/frame methods are available for the disposable isolated lab flow; nothing imports these into the normal Player or enables a transfer. Both models' generated distinct constructor cases ran at zero guest cycles in Node and real Chromium. Invoke `node --test dev-harness/color-ir-browser-runtime.test.mjs` and `python dev-harness/color-ir-browser-runtime-browser.py`.

For stock acceptance the isolated runtime is now available, but an independently reviewed exact firmware revision, current session flag/context measure, native payload timing/capture for the known-good same-model JPEG and genuine guest menu→reload→rollback evidence remain missing. The new endpoint deliberately does not generate any of those. Do not use the generated RAM address or test bytes as stock data.

### Separate generated lifecycle probe

```sh
COLOR_IR_GENERATED_TEST=1 bash dev-harness/color-ir-browser-build.sh /tmp/color-ir-lifecycle-probe.wasm
node dev-harness/color-ir-lifecycle-test.mjs /tmp/color-ir-lifecycle-probe.wasm
```

The opt-in probe uses the original model constructors (P’s 13, iD L 12),
native IR MMIO, and generated RAM addresses/data only. It checks no RX
at 319 cycles and delivery at 320, TX unavailable before its native
deadline, quiet detach/re-attachment without buffered old output,
and refused save/restore after cancellation with an unread guest byte.
A separate pristine generated 98,128-byte CCP1 from each constructor
restores and recaptures byte-for-byte in the pinned unchanged private
candidate; the other model is rejected even with the same generated image
digest. Bare original IR deliberately has no PN512-style numeric turn or
sender/frame identity: the probe proves queue isolation across attachment,
not detection of a stale externally resubmitted byte. A later transport
integration must bind deferred callbacks to the current attachment epoch.
The probe is not a pinned runtime, is not served by the app cache, and
proves no stock, item, physical wire or transfer.

### Interactive generated endpoint for a two-context transport test only

```sh
COLOR_IR_GENERATED_TEST=2 bash dev-harness/color-ir-browser-build.sh /tmp/color-ir-interactive.wasm
COLOR_IR_INTERACTIVE_WASM=/tmp/color-ir-interactive.wasm node --test dev-harness/color-ir-interactive.test.mjs
```

The separate fixture (Zig 0.15.2 SHA
`7b7155df94d4f1ceab316888d3fa4c40995b1c5433d1fe4e32a8879db1f8c2cf`)
only constructs a generated blank image with a reset vector; it executes
no guest CPU program and accepts neither firmware nor saves. Its original
archived native peripheral functions do the guest-equivalent MMIO write
or read, timing, queues and detach. The wrapper pins the exact fixture
before compiling, requires zero imports, and creates independent state
for every instance. The physical profile remains shared; native model
13 (P’s) uses a generated direct session flag and model 12 (iD L) works
with the independent indirect bootstrap address still empty.

`openGeneratedColorIrEndpoint({binary,model:'ps'|'idl'})` returns
`connect()`, `writeGuest(byte)`, `advance(1..4096)`, `offer(byte)`
(all boolean); `cycles()` (BigInt), `take()` (owned byte array or null),
`readGuest()` (0–255 or null), `state()`,
`disconnect()` (clean/discard-required/unavailable), and `free()`.
Original TX reaches the host after exactly 320 generated peripheral
cycles. RX depends on its **native absolute next-ready deadline**, set
when originally armed and when it last accepted input; if the deadline
has elapsed before host offer, the next positive native step can deliver.
Transport tests must preserve pauses and scope source/target to the same
selected model and attachment epoch; original UART bytes do not carry a
host model, sender or epoch tag. An explicit connection barrier can hold
each endpoint's clock until its test peer has acknowledged the same
phase. A native byte receipt or exact cycle count is not game/stock,
IR physical radio, JPEG, or inventory acceptance.

The separate probe is not added to app precache, runtime, or distribution.

### Unread receiver overrun guard (generated-only, independent P’s and iD L)

Native archived receive scheduling permits replacement of an unread RXDATA after 64 byte cycles. The prior isolated adapter could silently lose the first byte and then label a drained guest clean. Native GCC/UBSan reproduction failed at cycle 21,120 before the fix. The isolated adapter now faults only at the exact original deadline while an unread latch and queued byte exist, preserving the first byte; pre-deadline scheduler availability remains valid. Generated native lifecycle probes confirm 21,119/21,120 for both models and require discard with no checkpoint even after readback. The ordinary same-model signed network exchange still passes; a deliberately unread two-byte network transfer closes both peers and refuses later ticks. No retail core or native game transfer was enabled. Rebuilt candidate SHA-256 `3d240933755c68c29f44aa15a18419f1dd95d78cd5a6258f363248f9b0073ea8`, interactive SHA-256 `7faee0b46b37a70e15346a262fd2e9e89ffc9045220b93d1308d8d206104143c`, both independently rebuilt byte-identical; these replace the previous private pins only.
