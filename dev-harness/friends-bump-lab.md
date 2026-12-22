# Original Friends jewelry Bump, separate from Tama-Go and Dream Town

The [original Bandai Friends manual](https://www.manualslib.com/manual/1576735/bandai-tamagochi-friends.html)
documents Bump gifts and Jewelry Box. Use one exact native gift from
an independently measured pair; record the sender's observed before and
after counts rather than guessing depletion or assigning gift IDs.
Neither this documentation nor the existing simulation specifies wire
framing, a physical-layer handshake, or Friends ↔ Dream Town compatibility.

The existing pinned original T7 source regression
`bash dev-harness/friends-t7-isolation-native-test.sh` confirms original
Friends bypasses Tama-Go `T7_LINK` CPU traps, IR TX/RX/LED route and
figure SPI is unrelated; the positive Tama-Go control shows those effects
were real and model-specific. Shipped `t7-local/t7-local.wasm` likewise
has no Friends Bump ingress/egress. A measured original pair and a
native model-specific Bump adapter implemented against that capture
are required. Do not substitute 4U PN512, Tama-Go SPI/IR, dynamic code
folders or local JSON drafts.

The browser acceptance helper normalizes only an operator-authored
measurement timeline: bounded monotonically ordered non-overlapping
physical observation spans (µs, actor role, byte count, digest), not
actual RF frames. It refuses invalid windows, unbound trace/source,
foreign editions, same-instances, wrong native transport, cancellation
and absent quiet state. Exact local approved separate source and
recipient firmware identities and acquisition revisions are required.
Before any acceptance, independent native controls must show actual
jewelry receipt and a persistent exact native count on both fresh
reopens. Preserve both displaced saves and freshly restore both exact
originals. The pinned actual shipped T7 WASM verifies and recaptures
each provided T7P1 pair for the right native Friends hardware profile,
not a mock. A generated test also proves this native save/restore
component, but does not implement the Bump radio or certify a gift.

Run `node --test dev-harness/friends-bump-lab.test.mjs`. Still missing:
independently witnessed original Friends real pair hardware capture,
a same-model native Bump endpoint that implements those measured
semantics, authorized exact disposable firmware/checkpoints and
real stock menu/reload/rollback outcomes. No stock or gate changes.

## Isolated original Friends capture-discovery observer

`bash dev-harness/friends-mmio-trace-test.sh` builds a native GCC/UBSan
test from the exact corresponding archive. It adds metadata-only
callbacks at `t7_memory.c`'s actual interpreted `t7_io_read` and
`t7_io_write` slow paths (native 0x3000–0x3fff MMIO), and clears its own
observer on native `t7_release`. The checked source hashes are in the
script. The observer runs Friends-only, only during the original
single-instruction interpreter, and covers a narrowed range of port and
IRQ/control addresses (low registers 0x11–0x16 and 0x70–0x7f). This is a
capture window, **not** a Bump register map. It records original MMIO
addresses, instruction-start cycle count and read/write direction, not
values, ROM, PC, EEPROM, pin edges or physical timing. SPI, other
registers, and host reads outside a traced instruction are not logged.

The generated 6502 program proves ordered records, exact
instruction-start counts, bounded overflow accounting, native close and
cancellation teardown, and identical observed CPU/register/IRQ/RAM
state relative to the untraced run. Tama-Go and a closed guest cannot
start. There is no shipped observer, no Bump transmit/receive,
and no interpretation of unknown line data.

For the next real capture, use two authorized exact original Friends
revisions and align the native Bump menu/ready/transfer/return timeline
with an independently measured physical pair. Start with an idle/no-peer
and unrelated-menu control on the same revisions. The instrumented
interpreter can localize candidate port accesses but cannot replace an
independent physical capture or measure an uninstrumented accelerated
path. A missing access in this bounded window means only *not observed*.

### Actual original Friends browser scheduler capture discovery
`friends-browser-trace-build.sh` compiles the original pinned T7 source,
wraps the existing interpreted CPU step boundary inside the real
scheduler, and observes actual slow MMIO read/write entry in the
limited 0x11–0x16 / 0x70–0x7f register windows. The native scheduler,
video/IRQ/RTC/sound and checkpoint code are unchanged. Only addresses,
direction and cumulative **instruction cycles** are recorded; IRQ/host
access outside a guest instruction is excluded. This is neither a
Bump chip model nor physical timing measurement. It cannot infer
radio frames, direction of a wireless exchange or receipt of jewelry.

The private Dev Harness operator requires exact authorized original
768 KiB Friends and firmware SHA/revision; optional T7P1 is the exact
same native Friends checkpoint with independent SHA. No Tama-Go
profile, guessed Bump register writes, EEPROM modifications, or
existing pet. Record separate idle/no-peer, unrelated-menu, Bump-ready
and return/cancel windows, at most 4,096 address records and
120,000,000 cumulative instruction cycles; explicit overflow/truncation
rather than false no-activity. Compare these with independently
measured physical original Friends pair. UI labels user-observed phase
unverified. Native frames are only display; no radio transport.

`node --test dev-harness/friends-browser-trace.test.mjs` uses a tiny
generated original 6502 polling program (no retail content). The same
scheduled trace and untraced execution yield byte-exact T7P1 battery,
live state and LCD; also compare with the **unchanged original shipped
T7 WASM**. Verify overflow, cancel, wrong model and exact fresh private
checkpoint. Source reproducible build originally
`0aece30708e7a861305d46ccede8744db7b452b46cce6776803976b6628b93aa`.
Actual browser `python -B dev-harness/friends-browser-trace-operator-browser.py`
uses generated file only. Retail Bump remains blocked on stock original
Friends/Dream Town-specific firmware and independently measured native
Bump capture; no new stock or transfer acceptance.

## Original Friends BFF source-reference envelope (not the retail guest path)

The primary reverse-engineering account [Emulating the Tamagotchi Friends NFC](https://natashenka.ca/emulating-the-tamagotchi-friends-nfc/)
reports a physically successful two-transmission **BFF Bump**, distinct from
an arbitrary jewelry gift or SMS. [Playing with the RFID](https://natashenka.ca/playing-with-the-tamagotchi-friends-rfid/)
identifies its approximately 125 kHz carrier, not 4U FeliCa/PN512. The
[modulation observation](https://natashenka.ca/230/) and later
[RFIDler experiment](https://natashenka.ca/emulating-the-tamagotchi-friends-with-a-rfidler/)
independently describe a byte separator and unequal bit gaps.

`friends-bff-envelope.mjs` implements only a clean-room digital envelope of
the published [Proxmark source](https://github.com/natashenka/Tamagotchi-Hack/blob/b88aa36c5bf0e75197a8b3f85903513c5cb2037e/TamagotchiFriends/proxmark/armsrc/lfops.c)
(SHA256 `f44db7176d7801dcb2c37111287751f01310cd7e7bd03cfd0e7513c2303b99ec`).
The author's [`RFIDler/tama.py`](https://github.com/natashenka/Tamagotchi-Hack/blob/b88aa36c5bf0e75197a8b3f85903513c5cb2037e/RFIDler/tama.py)
(SHA256 `397de027839f04597fa34eb22b3bbecbfe5fba65844a7d4c5aa424cd5b147b88`)
independently confirms MSB-first, the 19/9-byte two-transmission example,
0xf0 header and additive low-eight-bit checksum excluding the header.
Numeric timing parameters are from the actual Proxmark `WriteTIbyte`
function: requested high 540 µs; low 270/650 µs for zero/one; high150 µs
for each data bit; low210 µs byte end. The nominal 100 ms gap is the
published transmitter's delay, NOT a proven retail handshake deadline.
The codec returns separate pulse lists (342 and 162 segments). It rejects
missing/extra segments, wrong polarity, width, malformed checksums and
cross-family profiles. Tolerance defaults to zero and max40 µs is a lab
analysis option, not measured hardware tolerance. No physical carrier
emission, microphone, NFC, GPIO assignment or guest mutation exists.

The prior stock gesture capture requirements remain: the archived T7
Port A input currently combines only button and figure bits, Port B
reads EEPROM; neither maps a proved Friends Bump receive line. This
source-reference envelope helps compare future lawful physical captures
without inventing a receiver address, reusing another NFC core or claiming
that the source-reference frame itself constitutes stock acceptance.
This specifically covers BFF Bump reference traffic, not gift/SMS or
Dream Town variants. The public source does not supply an exact capture
of the requested native gift. No ROM/dump/source code from the reference
repo is bundled. No gate change.

Tests: `node --test dev-harness/friends-bff-envelope.test.mjs` (4 suites,
all 256 generated checksum-bearing second-message byte values), and
`python -B dev-harness/friends-bff-envelope-browser.py` (same 256 values,
8 negatives, real desktop Chromium and Linux WebKit). Pure software
source-reference only; not native guest, stock acceptance or physical iOS.

### Native source-grounded PA7 input experiment

The [Bandai FCC circuit diagram, exhibit 2483636](https://fccid.io/PQ337480DDTG14/Schematics/Circuit-Diagram-2483636.pdf), dated 2014-06-13 for US FCC ID PQ337480DDTG14, is stronger than a guessed GPIO address. Its right-side NFC/RFID circuit shows PB3 feeding the antenna network and PA7 on the Q3 collector with pullup R7. PA6 is the distinct Q1 collector path with pullup R17 tied to PA5. The chip symbol identifies PA7 pin144, PA6 pin143, PA5 pin142, PB3 pin132. This evidence identifies a **candidate PA7 digital envelope input for that schematic**, not the exact stock logic/polarity/timing or European/Dream Town revision. The Q3 collector suggests active-low sensing; the experiment intentionally normalizes the published transmitter carrier envelope to an active-low PA7 input. PA5/PA6/PB3 and actual RF electrical characteristics are not modeled by this test.

`friends-bff-native-pa7-program.py` creates one fixed 786432-byte generated 6502 program, SHA-bound to its isolated native sidecar. There is no arbitrary ROM upload API. The original T7 `io_read_porta` retains all native bits except PA7 configured as input during this generated fixture; input PA7 receives only the reference pulse durations. Original native scheduler runs each pulse using actual emulated CPU cycles, not host timers. The guest waits for the start edge, counts real instruction loops, shifts each byte and verifies two headers/additive checksums. Actual guest WRAM contains all 28 bytes across the 19+9 reference messages; the terminal PC is 0xc077. Checksum corruption returns 0xe1 instead of 0xa1; truncation or cancellation never reaches completion. Original native EEPROM is unchanged. No stock ROM, native in-game menu, real RF, gift outcome or retail claim.

`bash dev-harness/friends-bff-native-pa7-test.sh` checks the genuine native C interpreter under UBSan (3 cases). `ZIG=/path/to/zig bash dev-harness/friends-bff-native-pa7-build.sh /tmp/friends-bff-native.wasm` builds the separate generated-only native WASM. `python -B dev-harness/friends-bff-native-pa7-browser.py /tmp/friends-bff-native.wasm` checks actual Chromium and Linux WebKit (4/4 each), original native capture/restore, exact T7L4/EEPROM/LCD baseline/displaced/rollback, invalid pulse no mutation, native 28-byte WRAM equality, and partial checkpoint refusal. The wrapper restricts admission to generated baseline or known exact terminal WRAM/PC/result; it is not an external checkpoint security or attestation system. No regular engine binary/source change and no production radio API. Next: obtain exact authorized US and separate other regional stock, compare actual native Bump menu PA7/PA6/PB3 trace against lawful physical pair and validate a receiver mapping before enabling any guest transfer.

Generated private candidate WASM SHA-256 `2e88cc9a508d94907390ead474b97803d6bb770fc955258f6c0247d25e8a6545`, two byte-identical pinned Zig 0.15.2 builds.

### Native PB3 carrier reference — synthetic test only (Dec 21)
The Bandai FCC schematic identifies PB3 as the antenna network drive. This
separate fixed generated 6502 image writes the original native `$3015/$3016`
GPIO direction/data registers and emits 125 kHz square-wave clock transitions
through the actual original native instruction scheduler; it does not drive or
observe a physical radio. PB0–2 are held low (EEPROM off), PB4 is high (SPI
idle); the first diagnostic intentionally exposed the checkpoint guard when
EEPROM was left powered, corrected by the generated program's explicit pin
directions. No production code is replaced. The private build's observer
records changes only from native instruction-completion cycle counts, not a
host-supplied bitstream. 12,264 edges (each intraburst half-period 16 cycles at
4 MHz), 252 bursts; exact trace at 1ms and 10ms scheduler slices. Generated
bursts are 536/152us and measured gaps 267.5/648us, ordinary tails 207us,
100110.5us interpacket low, terminal 204.75us. These are measured generated
digital values, distinct from the published nominal Proxmark reference.
The strict generated trace decoder normalizes those bounded values to that
reference, checks both original 19/9-byte header/checksums, then *canonical*
504 envelope pulses are fed into a separate fixed native PA7 receiver. That
real generated native CPU consumes 28 exact bytes, reports A1, and its
EEPROM is unchanged. Six malformed traces rejected, partial TX state capture
refused, and fresh RX checkpoint/LCD/EEPROM restored exactly for baseline
and displaced result. Neither an analog PB3→PA7 circuit calibration nor a
retail gift/Bump receiver is proven; PA5/PA6 behavior is still unmeasured.
All retail transfer locks remain held. Run
`node --test dev-harness/friends-bff-native-pb3.test.mjs` (3/3),
`python dev-harness/friends-bff-native-pb3-browser.py` (Chromium and Linux
WebKit independently, not iPhone). Generated-only WASM SHA-256
`a4a8b6799fd85a57b1dd59e821227e39c77bbddf93e2b14758b86dcef37b8d21`.

Follow-on direct measured digital-cycle bridge: the separate fixed measured
PA7 build admits only the observed native trace widths (2144,608 carrier;
1070,2592,828,819,400442 idle cycles and the 4000-cycle prime). It feeds
**those exact cycle lengths**, not the nominal Proxmark normalization,
through the actual native scheduler with original instruction-debt carry.
960101 scheduled receiver cycles including prime produce A1 and the exact 28
native WRAM bytes. The quarter/half-microsecond intervals are preserved.
Wrong duration, mid-transfer capture, terminal extra input and injection
after restored baseline/terminal all refuse; exact EEPROM, native checkpoint
and LCD restore compare baseline and displaced state. The separate RX
candidate is fixed generated-only (no ROM import), SHA-256
`62f761cecf2a6f61b1675a97ee24a8e6015f6a10a319ca10b6bd61f81ce5b67e`,
two reproducible builds. Node4/4 and each browser measured plus canonical
paths passed, six trace negatives. This assumes carrier-envelope hold to
one half-period after falling edge: no analog antenna/bandpass/PA5/PA6
behavior or stock Bump acceptance has been established.
