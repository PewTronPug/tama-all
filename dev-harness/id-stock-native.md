# Original standard iD isolated native UART replay

A separate **4 MiB original standard iD** source build, not the current
8 MiB public iD, Melody, iD L or P's. The source-only pinned GPL archive
`maragotchi/tamaemu@7a068d0` has SHA-256
`1fa5d0eb0167ce3a9908a3c89dbcebfb7ca3bb0a66936058e60c613165ce23f1`.
`id-stock-native-build.sh` compiles the original CPU, peripheral, LCD,
and local Link FIFO with Zig 0.15.2. No sockets, DLC writer or flash
installer. The only additional peripheral hook counts actual reads of
the ready IR_RXDATA register before it clears. A dropped, overwritten,
unread, overflowed, or unacknowledged byte quarantines the isolated guest.
TX is compared only after native hardware readiness; no asserted
per-byte physical carrier timing or inferred proprietary record format.

**Input:** private Dev Harness / Original iD diagnostic. Select exact
authorized 4 MiB standard iD firmware and independently reviewed
SHA-256, revision, and fixture mode. Use native controls to reach the
observed baseline; release all controls and take an in-process checkpoint.
No external raw checkpoint import, no conversion to CCP1. The diagnostic
uses a fresh guest from the exact baseline handle. The trace is bounded
JSON, schema `original-id-native-uart-receive-v1`, model `id`, profile
`original-id-4MiB`, firmwareSha256, baselineStateSha256,
baselineFlashSha256, steps. Each step uses absolute *relative to baseline*
guest cycles `at`: `tick(cycles, after)`, `keys(mask)`, `rx(byte)`,
`tx(byte)`. RX arrival is measured at the guest-cycle FIFO boundary;
TX is a captured drain point, not a physical optical waveform. Match
every RX read and every TX byte; require zero unread bytes, released
keys, idle TX and flash. Fresh native recapture and rollback compare both
session and flash digests. Receipts explicitly distinguish fresh native
restore from browser cold reload. No stock proof is implied.

Generated echo ROM is a tiny original S1C33 instruction sequence, no
retail ROM, game, item, menu or save offsets. It configures the original
receiver, polls native ready, reads the FIFO and echoes an opaque byte.
`node --test dev-harness/id-stock-native.test.mjs` exercises exact
private state restore, unread discard, wrong model/raw checkpoint,
mismatched TX and full generated guest CPU echo with exact rollback.
Native C probe additionally distinguishes register read from queue
admission; only the generated probe exposes direct MMIO tests.

Retail verification remains blocked on separately authorized original
standard iD firmware, independently captured original sender/receiver
transaction and stock native menu/LCD + actual browser cold reload and
rollback. Media variants and original-vs-public integration need their
own independent gates. None of the 22 gates can change here.

## Original iD full generated CPU paired packet

`proveGeneratedOriginalIdPacket({binary,fault})` accepts only the pinned
original standard iD native candidate (not the 8 MiB Color core) and
a bounded generated diagnostic fault choice. Both original 4 MiB CPU
programs are generated within the module, with distinct lane hashes.
They arm the original IR UART at the reviewed probe divisor 4,
wait for the original native A button, then alternate actual CPU
TXDATA writes, RX-ready polling, RXDATA read and A0RAM stores.

Each independent lane advances in 512-cycle barriers before delivery
of either peer's native output. At 1,024 cycles, both are waiting
before sending and hold exact native private baseline snapshots.
After 98 paired barriers including the final quiet slice, both
reach the terminal PC at 51,200 executed cycles. Each lane provides
24 single-byte chunks and native counters offered/consumed/drained
24, waiting 0. The exact opposite bytes appear in the original
native state at unique offset 2,452, with actual CPU registers
and terminal PC matching. The original 4 MiB NOR is unchanged.
Fresh native restore compares full private native and NOR bytes,
hashes, LCD and cycles; baseline rollback retains the displaced
terminal independently. A pending canceled exchange at cycle
3,072 quarantines both original guests and rejects capture, then
both baseline snapshots restore exactly in fresh guests. Injected
one-byte corruption produces the corresponding real receiver RAM
difference, rejected rather than reported as a real transfer.

```sh
node --test dev-harness/id-stock-native.test.mjs
CHROMIUM_RUN=/path/to/chrome-headless-shell timeout 120 python -B dev-harness/id-generated-packet-browser.py
```

All results remain **SYNTHETIC TEST ONLY**, with no cross-model
acceptance, actual IR capture, proprietary format, retail menu,
media download, or stock proof. Browser proof is cloud desktop
Chromium/Linux WebKit only. Original iD stock, physical reviewed
sender/capture, and actual native menu acceptance remain necessary.
