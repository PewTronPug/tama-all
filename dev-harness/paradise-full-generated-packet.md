# Generated-only full native UART packet diagnostic

SYNTHETIC TEST ONLY. The exact pinned full native BrowserCore loads two
fixed Thumb programs, not user firmware or saves. Each program sends
three 12-byte bursts through native THR (16-byte hardware FIFO), polls
LSR data-ready, reads RBR and executes STRB to SRAM at 0x18004000. Each
native CPU records 36 ordered bytes supplied by its opposite guest.

The paired runner advances both CPU guests in 50-microsecond slices
before forwarding either native TX output. The successful generated
schedule is 19 equal barriers, 91,213 executed cycles per CPU, and 18
host chunks each ([2,2,2,3,2,1] repeated three times). Each chunk fits
within the bounded generated 12-byte limit. Both native SRAM buffers
must exactly equal the opposite program's generated packet; all native
queues empty, no dropped/lost/discarded data, same session epochs.

Truncation produces a one-cycle mismatch (9,600 vs 9,601) at barrier 2;
the runner refuses the session, rather than compensating by silently
advancing one guest. Reordering reaches terminal CPU state but wrong
SRAM contents and is rejected. Cancel, truncated and reordered run
explicitly detach both native queues without further CPU steps; an
oversized input is refused before entering the native controller.
These are diagnostic results only, not a retail framing or link claim.

```sh
PARADISE_FULL_CANDIDATE=/path/to/exact/candidate node --test dev-harness/paradise-full-generated-packet.test.mjs
```

### Generated native UART recipient with real scratch flash DMA mutation

A separate `paradise-generated-uart-flash.mjs` diagnostic on the exact
full isolated candidate (WASM c947067e… / JS 2edb0066…) uses two fixed
generated Cortex-M programs. A native sender transmits three 12-byte
bursts; recipient receives through actual UART RBR, stores 36 bytes,
accumulates the sum of the first 34 in native CPU r7, reconstructs the
last two checksum bytes in r6 and compares. The two intermediate
acknowledgments (0x06), valid terminal 0xa1 and invalid terminal 0xe1
belong only to this generated diagnostic, never claimed stock UART.

The recipient CPU itself writes the original flash-controller DMA
registers at 0x40022100 (MEM, LEN, FLASH, CTRL), transferring all 36 bytes
from SRAM 0x18004000 to **generated-only scratch** flash offset
0x100ff0, then a second native DMA transfers that same record back to
separate SRAM 0x18004100. The exact two changed 4KiB pages contain
nothing else changed, and original native flash-controller log
witnesses write then read. This deliberately does not map any stock
inventory or save address. Source: corresponding Capybara
`crates/capybara-core/src/emulator/peripherals/flashctl.rs` and
`emulator/mmu/mod.rs`; this model's DMA completion is instantaneous,
not physical timing. Sender flash remains unchanged.

On the equal requested 50 microsecond emulated slices, native cycle
overshoot differs between the two different generated programs:
terminal 105605 / 105631 cycles (maximum bounded skew26, ceiling64)
after 22 slices. Native queues are all empty, 36 recipient bytes and
three sender ACK bytes consumed, native reported loss/drop/discard and
boot/controller epochs unchanged. Actual recipient checksum4643,
transmitted checksum4643; actual guest scratch flash two pages and
readback SRAM match. A designated one-bit corruption makes native sum
4644 while transmitted checksum remains4643, returns 0xe1 and writes
**zero** flash pages. Cancel at slice3 detaches without more CPU ticks,
and truncated final burst times out at bounded 120 slices; both leave
recipient scratch flash untouched. Fresh native exact serialized
checkpoint, LCD, PC and cycles restore for both baseline and terminal;
rollback and retained displaced state are exact. The complete 16 MiB
generated firmware is deterministic and no external save/ROM/input is
accepted. These proofs are only native generated electrical/data
persistence mechanics, not an actual My Lab or Neon receiver, guest
menu, reward, playdate or Send Food/Lab Invite acceptance.

`PARADISE_FULL_CANDIDATE=/absolute/candidate node --test dev-harness/paradise-generated-uart-flash.test.mjs`:
5/5; actual desktop Chromium/Linux WebKit
`PARADISE_FULL_CANDIDATE=/absolute/candidate python -B dev-harness/paradise-generated-uart-flash-browser.py`
covers four cases each. No stock fixture, physical iPhone, real
browser cold-close for this new flash path, or native retail pass.
The previous one-byte browser cold ledger is a separate fixture.
All 22 transfer gates remain locked.
