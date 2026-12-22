# Interactive generated Paradise and My Lab UART fixture

This native software fixture uses the original `UartController` source files
from each separately pinned Paradise and My Lab corresponding source archive.
Their UART source is identical byte-for-byte, but Rust compiles independent
types and each generated endpoint independently owns its native state.
It does not build or open either game's CPU, firmware, checkpoint, keys,
inventory, gameplay, or physical peer link.

```sh
# Use official Rust/Cargo 1.85.1 and matching wasm32-unknown-unknown std.
# Set CARGO_HOME to an authorized writable cache if needed.
PARADISE_UART_INTERACTIVE=1 bash dev-harness/paradise-uart-wasm-build.sh /tmp/paradise-uart-interactive.wasm
PARADISE_UART_INTERACTIVE_WASM=/tmp/paradise-uart-interactive.wasm node --test dev-harness/paradise-uart-interactive.test.mjs
```

Exact local build SHA-256
`0e5295c4b2a41dd6573aef3d446db7f969c69f400fa27fa5980ded834e4b9705`.
The isolated browser JS facade copies caller bytes, verifies the exact
identity before compiling, and accepts no inputs aside from the binary
and the selected generated UART model. The fixture has no WASM imports.
It is not bundled into the app or precache.

- `openGeneratedParadiseUartEndpoint({binary,model:'paradise'|'mylab'})`
- `connect()`, `writeGuest(byte)`, `offer(byte)`, `advance(0..50000)`: boolean
- `take()`: independent `Uint8Array` or null; `readGuest()`: native byte or null
- `cycles()`: BigInt. `irq()`: native receive interrupt. `state()`:
  detached, armed, or discard-required
- `disconnect()`: clean, discard-required, or unavailable; `free()` closes it

Guest-equivalent DATA register writes are delivered by original paced UART
logic. At the fixture's 96 MHz/default baud, the first TX byte is absent
at 2080 cycles and ready at 2081. Native RX is host-paced: a separate
explicit zero-cycle UART pump can move offered bytes into the guest's RX
FIFO and assert IRQ without moving the cycle clock. Each direction is
capped at 16 bytes total pending in the fixture's combined native/host
queues so a full queue returns false instead of silently dropping a byte.
An unread/queued byte makes detach a discard rather than a successful
transaction; the host clears line and peripheral state using the original
methods. Clean detach allows clean reconnect in the same generated
endpoint.

This is an appropriate fixture for a separate ordered browser transport
test with local model/turn/epoch checks and a pause barrier around native
advances. It does not implement a retail gift/playdate, indicate any
firmware or planet compatibility, establish a real cable/radio timing,
or unlock the stock transfer gate.
