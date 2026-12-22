# Meets / On Station accessory lab (private)

[Bandai's Meets manual, DOWNLOAD](https://toy.bandai.co.jp/assets/products/tamagotchi/documents/4549660442523000.pdf#page=9)
documents Station downloads and the native Treasure Box → Accessories
destination. It separately describes app communication. [Bandai's Station
service notice](https://toy.bandai.co.jp/ja/topics/01_17112/) documents
withdrawal; the regular in-store service is not an assumed test resource.
The manual does not specify a measured Station wire envelope or confirm any
exact English firmware's accessory compatibility. No invented title is a
stock accessory. IR/BLE/USB framing is unresolved for this exact path; do not
substitute toy-peer IR or app BLE by inference.

The actual shipped `pkg/pocketpet_wasm_bg.wasm` exposes
`browsercore_care_profile`, `meets_flash_base`, and `meets_sram_base`.
No native `browsercore_{wire,uart,ir,ble,usb,station}*` peer endpoint was
found. Existing `meets-content.mjs` parses TAMAGO records, maps content to
the running core's flash/SRAM and plans a local checkpoint edit; that is
**Meets Studio only**, not Station reception. The related Paradise UART build
is for a different device and is not a workaround.

The separate [Paramix T18 source at 8f7c6a6](https://github.com/mameise/Paramix-Studio/tree/8f7c6a61a9eedf2d5f9b7ceba197385dd153255f/t18)
does expose narrower mechanisms, none verified as the Station receiver:

| Path | Source boundary | Scope |
| --- | --- | --- |
| Toy peer IR | `t18/src/core/t18soc.c:713`, emulated IrDA UART at `0xC0060000`; `tg18_link_ir_{in,out,avail}` | Timed peer bytes and a bounded receive FIFO, not Station framing. |
| Mobile app radio | `t18/src/core/t18soc.c:1073`, emulated radio SPI at `0xC0080000`, chip select GPIO `0xC0000064` bit 12; `T18_RADIO` | Radio-side model for the app path, not a Station receiver or stock browser BLE. |
| Alternate hardware host | `t18/src/app/main.c:1765`, `T18_LINK` over Paradise contact UART1 `0x4000B000` | Host bridge for a different runtime; does not add a Station endpoint to shipped Meets/On. |

Before implementing a Station-specific adapter, first correlate a measured
transaction from the exact native DOWNLOAD menu with its original sender
and identify which receiver peripheral changes relative to an idle
control. The app and toy-peer source paths alone cannot classify it.

For a generated, firmware-free source regression, run
`sh dev-harness/meets-toy-ir-native-test.sh /path/to/Paramix-Studio`.
The build extracts and hashes only the exact original T18 IrDA functions
from the pinned Git commit and runs them against test register/IRQ
scaffolding with two bounded host queues. It checks original native TX
readiness, timed RX, receive IRQ, 16-slot backpressure, reverse flow and
teardown. The original TX callback enqueues immediately; its modeled
busy status does not prove physical wire arrival time. This is not a
shipped endpoint or a native game run.
`meets-app-radio-telemetry.mjs` classifies only captured MMIO addresses
and read/write/cycle metadata, separately tallying shared GPIO accesses
without inferring chip select. It does not access radio bytes, authenticate
a trace source, or identify Station. Its inputs in automated tests are
generated addresses only.

The optional browser diagnostic is built locally from the same original
[Mameise/Paramix GPLv3 source](https://github.com/mameise/Paramix-Studio/blob/8f7c6a61a9eedf2d5f9b7ceba197385dd153255f/LICENSE);
no compiled binary is shipped. The pinned Zig 0.15.2 freestanding build
requires no imports. Its generated cable forwards only completed TX with
space in the remote host queue; the unchanged original functions enforce
RX pacing and FIFO capacity. Two independent WASM instances prove storage
isolation. This does not drive a CPU or prove an edition; no records, ROM,
radio/app bytes, or real peer captures are used.

```sh
# Run from checkout root with local Paramix-Studio and official Zig 0.15.2.
bash dev-harness/meets-toy-ir-wasm-build.sh /path/to/Paramix-Studio /tmp/meets-toy-ir.wasm
MEETS_TOY_IR_WASM=/tmp/meets-toy-ir.wasm node --test dev-harness/meets-toy-ir-wasm.test.mjs
MEETS_TOY_IR_WASM=/tmp/meets-toy-ir.wasm python dev-harness/meets-toy-ir-wasm-browser.py
```

Run `node --test dev-harness/meets-station-lab.test.mjs` for software-only
evidence. `planMeetsStationLocalCopy` applies the real existing Studio
accessory plan to isolated flash/state copies and proves exact rollback;
it cannot mutate the provided game state or certify any captured item.
Fixture records are only generated test bytes.

`exerciseMeetsStationDownload` reserves one bounded accessory case per
independently reviewed exact Fairy v057 or Magic v058 firmware (current
shared exact firmware whitelist; Wonder Garden refused). The manifest must
name the actual item as independently observed in the Station and receiver,
carry the exact accessory record fingerprint and ID, and bind the native
menu and measured receiver identity. A separate physical-capture review
record binds the raw trace digest, actual observed medium and hardware
reference to the chosen item/receiver fingerprint. A filename, TAR/ZIP
claim, checksum, Bluetooth pairing or successful local Studio edit is not
provenance for this record. A packaged or extracted Station payload may
not use the Studio record representation at all; until shown separately,
this is only an accessory fixture contract, not a universal Station format.

Before a real pass, supply a lawfully available original Station sender or
authenticated exact compatible sender capture and item, an actual native
download receiver endpoint (not a save writer), and one authorized
disposable exact firmware/save pair per edition. Using the measured
transport, independently observe native ready/receipt and absence→one item
in the exact native menu; cold-reopen in a fresh guest; then retain its
native displaced save, restore the original in a second fresh guest, and
observe absence again. No proprietary asset, trace or checkpoint is
distributed here. Even a complete callback sequence requires independent
retail review and does not unlock.

### Separate interactive single-endpoint toy IR fixture

```sh
T18_IR_INTERACTIVE=1 bash dev-harness/meets-toy-ir-wasm-build.sh /path/to/Paramix-Studio /tmp/meets-ir-interactive.wasm
MEETS_IR_INTERACTIVE_WASM=/tmp/meets-ir-interactive.wasm node --test dev-harness/meets-toy-ir-interactive.test.mjs
```

This is an independent native endpoint per WASM instance for transport
tests. Exact local binary pin:
`5b1e82c3d407f2c860ab356a41d47e5bd61d7449eeccb7aa3d79f7eecc70dbf2`.
It uses the original Paramix T18 UART functions, with generated register
state and no CPU, product ROM, save, or app radio code. The host wrapper
checks that pin before compilation and refuses other model labels or
any added firmware input. The test fixture is not precached or shipped.

`openGeneratedMeetsIrEndpoint({binary,model:'on'})` exposes the same
generated interface as the Color infrared preview: boolean
`connect()`, `writeGuest(byte)`, `offer(byte)` and
`advance(1..1000)`; `take()` is null or owned bytes;
`readGuest()` is null or one native FIFO byte; `cycles()` is BigInt.
`irq()` reports native receive-ready IRQ. `disconnect()` is
clean/discard-required/unavailable, and `free()` closes the endpoint.

TX becomes host-visible at the original generated 1000-cycle native
deadline, not at the callback that buffers it. An offered byte first
becomes eligible at the next explicit positive peripheral advance
(fixture host scheduling), and subsequent RX remains subject to the
original UART's one-byte-per-1000-cycle pacing. Native TX FIFO is 16 and
the fixture bounds combined receiver host/guest pending input at 32.
Unread input makes detach a discard. This software route is generic
toy IR, not Fairy/Magic/Wonder Garden compatibility, physical IrDA,
Meets Station, app BLE, or an actual in-game feature.

### Native receiver-discovery diagnostic (not a receiver)

`python3 dev-harness/meets-station-native-observer.py /tmp/meets-station-observer.so`
builds an isolated shared library from the pinned distributed source archive
using the original `T18_HOLE_IX` definition. It attaches passive hooks at
the actual T18 MMIO entry points, covering both known radio routes and other
hardware accesses without inferring which is Station. It exports begin/end
and bounded per-row readback of cycle, address, read/write and access width
only. No register data, guest state, firmware, sender data or transport
injection is exposed by the diagnostic. Overflow invalidates the entire
window, and nested use is unsupported; one disposable guest per process.

Real acceptance still requires timing windows from an uninstrumented
control and this observer, identical guest image, inputs, frame and full
native save across the exact DOWNLOAD interaction. Compare idle, app-menu,
toy-peer and Station attempt, with the genuine Station sender/verified
capture before attributing a peripheral. Keep short windows to avoid
overflow. No retail Station case was run. The C build intentionally uses the
same flags as the shipped core; its disabled optional radio emulation must
not be interpreted as probing a physical radio link. Test the diagnostic
with `python3 dev-harness/meets-station-native-observer.test.py`: original
MMIO handlers, generated register activity, no firmware.

`meets-station-native-window.py` drives the original CPU and SoC. Its
`--generated` test boots a synthetic seven-word ARM image and compares
independent native processes with observation disabled/enabled at every
cut (full serialized state and RGBA frame digests). Uninstrumented here
means the same locally built observer library with capture disabled.
Real control also needs an independent original retail/browser run.

```sh
python3 dev-harness/meets-station-native-window.py /tmp/meets-station-observer.so --generated
python3 dev-harness/meets-station-native-window.py /tmp/meets-station-observer.so \
  --authorized --edition 'Fairy v057' --rom /absolute/path/to/disposable-local.bin \
  --plan '[[0,250000],[0,5000]]' --capture 1
```

The second command is a format example, not a recipe to reach DOWNLOAD.
Supply a reviewed button sequence through the actual native menu. A plan
is up to 128 `[buttonMask,microseconds]` steps with each step at most
250 ms. The selected step is zero-indexed. Stock mode checks the existing
Fairy/Magic SHA-256 allowlist before opening each fresh guest. Keep all
stock data local; output contains only parity counts and aggregate MMIO
addresses. No external receiver/sender connection, flash writer,
injected reply, or retail acceptance is implemented by this runner.
