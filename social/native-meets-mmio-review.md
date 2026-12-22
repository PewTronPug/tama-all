# Independent generated native Meets/On T18 receiver and checkpoint audit

Run from D2 checkout: `python -B social/native-meets-mmio-review.py ../tama-phase1-private`.
The script checks the pinned corresponding-source SHA-256, builds the existing
passive observer and a second separately compiled control with identical
`T18_HOLE_IX` flags, and uses a fixed generated ARM program only. The control
adds two read-only native FIFO occupancy accessors to temporary source, not
production. No 8 MiB retail file, station payload, app data, browser save,
network or firmware writer is used.

Native UART 0xC0060000 read/write and 0xC0060010 status are distinct from SPI
0xC0080000. The shipped source flags do not enable `T18_LINK` or
`T18_RADIO`. In that source the UART host output is discarded and no incoming
bytes arrive. The SPI stub still queues a zero per guest write.
Native generated SRAM proves idle UART 0x40D0, busy after TX 0x4010, RX zero,
then idle again; SPI occupancy 1, ready bit 4, data 0, then quiet. There are 15
actual MMIO records; full native serialized state, SRAM, flash and LCD match
the control when the observer is on versus off.

## Actual native checkpoint defect (generated reproduction)

The archived `runtime-src/third_party/t18/t18soc.c` declares
`spi_rx[8]` and `spi_rxn` after `st_end`. `tg18_state_size` /
`tg18_save_state` serialize only up to `st_end`, and
`tg18_load_state` does not restore these FIFO fields. This is not merely a
host statistic: the original ARM program writes 0x6B to the SPI registers,
waits, then reads occupancy/ready. The fresh native checkpoint restore
drops the unread response: uninterrupted guest reads occupancy 1 and ready
4, while the restored guest reads both 0. The test exercises original
`pp_web_on_save` / `pp_web_on_restore` on separate native instances, verifies
the pending FIFO through the temporary read-only getter, and rejects
accepting any nonquiet checkpoint in the generated diagnostic. The
rejecting guard leaves the current native bytes and prior snapshot intact.
Raw pending save is intentionally exercised only for the defect reproduction.

Quiet restore is **not raw serialized identity**: exactly 14 bytes differ in
the pinned native x86-64 ABI because the loader's `intc_update` and DMA
status check materialize four formerly absent zero-valued MMIO entries
0xD0100030, 0xD0100034, 0xD0100038 and 0xD03001FC, incrementing the existing
register count by four. The test checks the exact map addition, all remaining
bytes, native CPU state, SRAM, full flash, LCD and displaced baseline.
No other byte is ignored. This is a generated quiet-state equivalence only.
No production save format is changed. Next candidate: defer checkpoint
certification to a verified quiet receiver boundary or add a versioned,
backward-compatible private extension preserving the pending FIFO, then
independently test exact stock firmware compatibility before changing any
production writer.

## Station remains blocked

No original Station sender/receiver transaction was measured. A real
Station-specific native receiver requires independently witnessed authorized
sender/capture, native DOWNLOAD-menu trace, actual observed accessory
receipt, exact compatible Fairy v057/Magic v058 firmware with independent
edition fingerprint, cold reload and rollback. Neither this toy UART
register test nor the radio stub supplies an incoming path or establishes
which medium Station uses. No transfer lock is lifted.

## Private optional FIFO checkpoint candidate (follow-up)

The candidate retains the native legacy serialized bytes verbatim and appends
a 68-byte, version-1 private trailer:

| Offset after raw | Content |
| --- | --- |
| 0..7 | exact magic `D2T18CP1` |
| 8..19 | LE32 version, trailer length, raw length |
| 20..31 | LE32 unread SPI count (0..8), then 8 RX bytes (unused tail zero) |
| 32..63 | SHA-256 of exact fixed generated ARM fixture |
| 64..67 | CRC32 over raw bytes plus the preceding trailer bytes |

The temporary candidate source verifies the **actual full fixed generated ROM
bytes** at capture and restore, rejects unrelated ROMs even if the original
generic native open succeeds, checks legacy native header, extension
magic/version/length/count/zero tail/firmware digest/CRC before invoking the
native restore, and only then reapplies the unread native SPI FIFO. It is
not a production format or stock firmware import. CRC catches corruption, not
authentication; the generated test additionally binds locally
captured bytes to an issued token and SHA-256 before calling native restore. The candidate does
not claim any FIFO guarantee with legacy raw checkpoints, which are still
readable only through explicit opt-in into a quiet destination and return
`LEGACY — PENDING FIFO UNKNOWN`. There is no fallback that silently treats
legacy as complete.

The regression forces the actual ARM program to save with SPI count 1,
reconstructs a separate fresh native instance, resumes both original and
restored CPUs, and sees occupancy 1, ready 4, data 0 in both guest SRAM
readbacks, ending at PC 0x20000118. CPU, SRAM, entire flash and LCD compare
exactly; the raw register-table delta is still exactly 14 known bytes, as
above. Fresh baseline and displaced state remain retained. Negative checks
cover wrong/truncated/oversized trailer, raw header, firmware revision,
foreign actual ROM, invalid FIFO count and tail, CRC, malformed legacy
request, and host digest/kind rejection. On bad restore, the actual native
pending count, complete serialized state, and earlier baseline are unchanged.

Run native candidate:
```sh
python -B social/native-meets-checkpoint-extension-review.py ../tama-phase1-private
```
Run temporary generated WASM candidate in cloud Chromium and Linux WebKit,
using local Zig 0.15.2 and the available Playwright/browser paths:
```sh
python -B social/native-meets-checkpoint-extension-browser.py ../tama-phase1-private
```
Neither script publishes a binary, reads stock data, changes production
save/RTC/UI behavior, or provides real iPhone Safari/Android proof. The
candidate does not serialize optional T18_RADIO hardware state, which is
disabled in the reviewed native build. Do not treat this fixed-generated
extension as retail-compatible before independently proving a backward-
compatible production path, authorized stock fixture, native receipt and
reload/rollback. The Station gate is still held.

### Full generated SPI capacity / partial-drain restore matrix

A separate exact generated ARM fixture drives ordinary guest GPIO button
edges to perform nine SPI writes (eight accepted, ninth ignored at capacity)
and eight reads. Fresh native restore is tested before every operation:
0→1 through 7→8, 8→8 backpressure, and 8→7 through 1→0. Guest-native
SRAM witnesses actual status count (saturates at 7 while internal count is
8), ready bit 4 while nonempty, and zero readback from the original
radio-disabled stub. The test does **not** claim nonzero radio responses.
Every representable count 0..8 is additionally tested through the explicit
legacy reader, which has unknown FIFO state and restores an empty FIFO.

Each of 17 continuations and 9 legacy cases runs in native C, cloud
Chromium, and Linux WebKit with fresh instances, exact CPU/SRAM/flash/LCD
canonical parity and displaced/baseline rollback. The candidate remains
private and generated-only.

```sh
python -B social/native-meets-fifo-capacity-review.py ../tama-phase1-private
python -B social/native-meets-fifo-capacity-browser.py ../tama-phase1-private
```

### Separate actual generated T18 ARM toy UART proof

The private candidate also compiles the pinned original T18 native source
with **`T18_LINK` only**, not `T18_RADIO`. Unlike the earlier peripheral-only
fixture, two independently instantiated real ARM CPUs now execute the
actual native UART MMIO instructions. Each waits on the generated native
button polling screen, then its own button direction chooses one fixed
four-byte message: lane A `A5 3C 81 6E`; lane B `47 D2 95 B0`. The native
`tg18_link_ir_out` callback queues the actual guest writes. The private
host does not expose the four-byte batch until the original native
`ur_tx_busy_until` deadline; independent guests stop ticking when each
reaches its own ready barrier. Both are ready before host forwarding,
without advancing either CPU during take/offer. This is a generated
batch cable schedule, not measured physical per-byte IrDA arrival or
network playdate.

The original native `tg18_link_ir_in` / `tg18_link_ir_avail` path and
`ur_feed` drive both actual CPU receive FIFOs. Both guest programs read
the opposite four bytes into their own native SRAM. Their native clocks
need not be numerically equal: in the pinned runs ready barriers are
27016/27040 cycles, actual receive callback cycles
27016,32168,37288,42408 and 27040,32160,37280,42400,
minimum native spacing 5120 cycles from the programmed divisor.
Native CPU terminal/LCD, full flash, SRAM, baseline and displaced
checkpoints are independently compared after fresh restore; the only
raw differences are the same 14 documented zero-register table bytes.
Host queues, unread native FIFO, and incomplete exchanges prevent
checkpoint certification. Cancellation during partial native receive
discards those guests and restores earlier same-lane owned baselines
into fresh native instances. Wrong-lane token, duplicate offer,
wrong/partial data, early take and pending checkpoint are rejected.
No generated fixture uses real player data, stock firmware or the
production browser runtime.

The original shipped `T18_HOLE_IX` build does **not** enable `T18_LINK`
or `T18_RADIO`. The app's optional radio source is separate:
`T18_RADIO` wraps SPI 0xC0080000 and GPIO chip-select 0xC0000064, with
`radio_xfer`, module message queues and optional phone host callbacks.
Those queues are outside the reviewed native serialized state and are
not exercised by this toy UART candidate; the earlier zero-response
SPI extension tested only the disabled-radio stub. A measured original
Station DOWNLOAD sender/receiver and stock menu receipt remain
required; no inferred Station medium or Bluetooth/RF interoperability.

```sh
python -B social/native-meets-toy-cpu-review.py ../tama-phase1-private
python -B social/native-meets-toy-cpu-browser.py ../tama-phase1-private
```

#### Signed cross-engine generated T18 toy UART diagnostic v8

Separate from the local batch cable test, the diagnostic v8 binds
`model=on`, `generated-t18-toy-uart-batch-20us-v8`, room and peer role
inside the existing pinned ECDSA peer-proof transport. Two independent
cloud Chromium / Linux WebKit instances create fresh disposable native
WASM ARM guests and a real ordered WebRTC DataChannel. Both explicit
Ready votes and both explicit Start votes must occur before any
native Start instruction. The first CPU can reach its original TX
completion deadline and stops ticking until the other is ready. The
signed exact four-byte native packets and fixed generated timing fields
(barrier/deadline 27016/25520 and 27040/25536) are checked before offer;
a peer signature is identity/message-integrity evidence, not native CPU
attestation. Neither
guest advances during either native-ready handoff. Subsequent explicit
native ticks use the actual source RX scheduler. A signed cancel
after one received byte freezes both states and refuses incomplete
native checkpoints; fresh same-lane baseline restoration is verified.
Signed incompatible profile, wrong 4-byte payload, and false timing are
rejected with no guest RX delivery and explicit cleanup.
The native checkpoint API now also requires either exact generated
button-poll PC plus zero SRAM, or exact generated terminal PC plus
opposite four-byte SRAM; serialized raw restore checks those same
boundaries, quiet native UART and same-lane terminal witness **before**
calling legacy restore. Cross-lane raw terminal restore is rejected;
host-owned checkpoint tokens also include the intended lane.

Run:
```sh
python -B social/native-meets-toy-signed-v8-browser.py ../tama-phase1-private
```
No user friend code, actual external player, live save, stock firmware,
Station payload, app BLE, public site, or transfer lock is touched.
This is a generated private WebRTC diagnostic using native toy UART
source; it is not retail multiplayer acceptance or an iPhone result.
