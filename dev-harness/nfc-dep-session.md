# Generated end-to-end NFC-DEP peer session (not retail)
Mode 5 keeps the actual archived 4U/4U+ modeled PN512 host sidecar connected over all nine exchanges. The new native nfc_ix_next_turn requires final RxIRQ, completely drained response and no queued host bytes; writes Idle and clears IRQ through original UART MMIO, never resets or closes between turns. Mode4/older source outputs remain separately generated and pinned. The new exact upstream phone module compiles the previously reviewed generated-only nfcpeer.c with original device.c, a minimal native phone wrapper and callback. Phone strictly accepts one generated nine-turn trace (not arbitrary wireless frames), actual host TX bytes enter the upstream native state machine, and the emitted response plan is scheduled at 9000 host cycles. Upstream native tick at the same cycle delivers the planned response; actual host FIFO drains it at 1132 cycles/byte, including optional CRC, then checks IRQ and rearm. The receiver's 300-byte generated non-Tama MIME record is assembled from actual UART bytes, not from a separate reference buffer. A new 4U and 4U+ session uses distinct host/profile/UID, exact binaries and a single detached caller snapshot.

node --test dev-harness/nfc-pane-dep-session.test.mjs: nine turns, 445 RX bytes, two 134-byte frames, 574627 guest cycles, exact generated payload and Type-A bare responses; malformed stage/late deadline/duplicate pending, cancel and cross-model/mutable caller rejection. This is isolated modeled software evidence: no stock firmware CPU executed, no genuine pack/retail guest state, no physical RF. All locks remain held. Rebuild pinned targets with NFC_GENERATED_TEST=5 dev-harness/nfc-pane-build.sh fouru|plus OUTPUT and dev-harness/nfc-dep-phone-build.sh PINNED_UPSTREAM_ARCHIVE OUTPUT. No external pack or network accepted. The next real task is binding the stock authorized guest to the isolated sidecar under exact firmware/pack compatibility, proving its CPU-native incoming menu/inventory and cold reload/rollback rather than promoting generated initiator exchanges.

## Actual separate original S1C33 CPU: all nine generated NFC-DEP turns

`nfc-generated-dep-cpu.mjs` now replaces the direct host MMIO initiator
in this **separate generated diagnostic** with fixed actual S1C33 CPU
programs on the existing independently pinned native mode-5 4U
`99b7b8aec86545ede82122f8196b7e5fc075259c48b58d888502bb63c8fff96a`
and 4U+
`2dd031be09f1c3baedc3c1bc54160c3a46d91b5204356c086ec2479f3eb8ab51`
binaries. Existing native upstream phone target
`78ef014ae8cf25260774c6aea52f1766b9ff2e4b893dc546e0d5a7cf58f3ca59`
supplies the same fixed nine-turn modeled Type-A/DEP/LLCP/SNEP trace.
Neither stock firmware/card, caller media, state, arbitrary network
data or any public game path is accepted.

Actual guest CPU initializes original SP/interrupt/calendar, waits for
native A, drives actual UART/PN512 TX/RX register instructions to write
FIFO, Transceive, StartSend, poll FIFOLevel, read FIFOData into own A0RAM,
then reads the final native TX/RX IRQ and explicitly issues Idle/IRQ clear
for every turn. The five initial activation/ATR/SYMM steps, three LLCP
fragments, and final RR complete on each independently selected model.
The scheduled native peer advances only along actual guest cycles;
one cycle early produces no response, at 9000 cycles exact delivery
matches the native phone plan. The guest's native RF FIFO pacing is the
existing modeled 1132 cycles/byte. Both models reach terminal native
PC33558572, cycle617404 (1028×20µs slices including quiet terminal),
zero measured peer-deadline overshoot. Native SRAM contains all **445**
received bytes, including two 134-byte modeled frames. Native CPU
stores nine actual final IRQ values 0x60; actual native RAM CRCs and
all record bytes are compared. The generated 300-byte non-Tama MIME
payload is assembled directly from native SRAM fragments, SHA-256
`ac719499ce0478fd0b3c3ad1f9fc2603caa3bbbc654f80d432c212057bf1f832`.
The host checks that fixed generated application payload; this is not
retail NFC content parsing by stock firmware.

Independent original native 4UQ1 and CCP1 checkpoints compare complete
native state, LCD, cycles and PC through fresh native restoration,
rollback and retained displaced state. Original internal NOR is
unchanged (4UQ1 exact zero-diff/zero-overlay 4UF4 tail and digest; CCP1
zero-diff/zero-overlay plus exact immutable digest). A designated
generated **payload** bit corruption changes the actual CPU-native
300-byte content SHA to
`86baf5493dfca652df4909c944badfdf930f397f6cdf301b2ef15b1a9835fee5`;
modeled frame CRC remains valid but generated semantic comparison
rejects. The long-frame turn6 cancellation at cycle217804 occurs when at
least 71 bytes are due into the 64-byte hardware FIFO: the original RF
model faults on overflow, so the still-healthy state establishes a
lower bound of seven actual FIFO reads; final RxIRQ is not present.
Native active checkpoint refuses, abort quarantines and exact baseline
rebuilds. No inherited cross-model acceptance.

`node --test dev-harness/nfc-generated-dep-cpu.test.mjs`: 7/7;
combined existing two-turn native CPU + nine-turn direct initiator and
new actual CPU suite 18/18. Actual
`python -B dev-harness/nfc-generated-dep-cpu-browser.py`:
desktop Chromium/Linux WebKit each 6/6. This is genuine generated CPU
peripheral/native mode and upstream virtual phone software evidence,
not real RF, firmware menu, downloaded item, actual 4U-to-4U+ peer,
Touch Card contents or stock persistence. Stock mode-specific firmware,
known-good reviewed card/app capture, native guest receipt, real cold
reload and rollback remain required for each lock.

### Native CPU full session through the capture-ready paced mode 6

The exact same independent generated CPUs and compiled virtual phone now
execute all nine actual native guest UART requests through the stricter
existing paced disposable ABI, without direct `nfc_ix_*` probes. Mode-6
4U and 4U+ binaries are separately pinned (SHA-256
`45f202550ad5c265258970598a5c812c11ce95213ee80ebf7b3c9f999f990247`
and `361d4a3d61413db55a4a34a90149f982374002e2a02dfb574fda1338716bf653`);
mode-5 test remains separate. No stock binary is accepted by this test.
Both terminal native paced counters prove **9 completed frames and 445
actual FIFO bytes consumed**, matching the SRAM and nine IRQ witnesses.
Mid-turn6 cancellation at cycle217804 now proves exactly **129 actual
bytes consumed** (71 of that incomplete frame after the first five
completed responses). No early delivery or duplicate acceptance; both
terminal cycles617404, PC33558572 and exact native fresh reload/rollback
plus displaced state retention match the prior generated mode-5 proof.
Both positive payload hashes and designated corruption rejection are
unchanged.

`NFC_DEP_CPU_TRANSPORT=paced-mode6 node --test dev-harness/nfc-generated-dep-cpu.test.mjs`:
7/7. `NFC_DEP_CPU_TRANSPORT=paced-mode6 python -B dev-harness/nfc-generated-dep-cpu-browser.py`:
desktop Chromium6/6 and Linux WebKit6/6. **SYNTHETIC TEST ONLY**; using
the stock-capture-ready ABI with generated input is not a stock
receiver/capture, menu observation, installed item or stock sign-off.
