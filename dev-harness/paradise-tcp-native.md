# Paradise documented UART/TCP transport through actual generated Cortex-M

**SYNTHETIC TEST ONLY.** No retail shared encryption secret, actual stock
firmware, inventory item, Lab invite, playdate, game menu or physical cable
is present. The pinned full isolated Capybara Link Room CPU/UART/flash
runtime is unchanged. The diagnostic's synthetic key is not a retail key.

The protocol field facts are independently documented by
[GMMan's Paradise Prongs Protocol](https://github.com/GMMan/tama-para-research/blob/3fe2cc57835895c5797ae01db347ce7202287e7b/protocols/tcp.md)
(commit 3fe2cc57835895c5797ae01db347ce7202287e7b). The reference describes
line-based PKT/ACK/NAK/ENQ, nonce + encrypted 12-byte header + data,
SHA-256-derived changing XOR mask, reflected CRC16/ARC, session setup and
type-specific packet flows. The shared stock secret is not documented.
The test uses only the fixed artificial secret in the isolated C/JS
sources. Current goal is genuine protocol execution in the emulator
peripheral—not an assertion that the generated firmware is the game.

The C program is freestanding Thumb/Cortex-M executable built with exact
Zig 0.15.2, no retail code. Stack is inside the original documented
128KiB SRAM AHB (0x18000000–0x1801ffff; stack 0x1801f000), not the
4KiB mailbox. Native CPU actually receives PKT command and every encrypted
byte from UART RBR, computes SHA-256 over received nonce + synthetic
secret, updates the XOR keystream in native CPU, checks session,
magic/type, sequence/complement and reflected CRC, and emits the real
ASCII acknowledgment/retry command via native THR. All data lengths and
native routines are deliberately bounded to fixed generated profiles.
Host codec independently creates expected ciphertext. No direct writes
to guest SRAM, no pre-decrypted payload or host SHA substitute in the
receiver.

* **Generated Lab transport type3**: actual session-set packet, 36-byte
  generated payload with CRC3189, native receiver decrypts and validates
  then ACKs. Actual native B alone permits native flashctl DMA to
  diagnostic scratch 0x100ff0 (across two pages) and reads back 36 native
  bytes SHA17ecd9ded177883157661bedf68e4dfc94ec5967a0606a3c42320c0d6cd2dc2e.
  Native UART RX85 bytes, terminal148816 cycles / PC236. Invalid CRC and
  wrong session receive actual NAK; wrong chunk index gets actual ENQ 0;
  valid retry completes; incomplete or pre-approval cancel never programs.
* **Generated Gift transport type2**: actual session setup, host sends wave2
  capability field 2, native code sends its independently encrypted
  capability response 2 (no connectionless flag). Host sends synthetic
  selection123, native responds to ASCII ECHO REQ, parks before local B,
  then sends encrypted synthetic selection456. Native sender derives
  SHA and CRC itself; full native ciphertext matches independent host
  oracle. Actual native RX107 and TX92 bytes, terminal312019 / PC488.
  Wrong session NAK and retry, wrong echo refusal, cancel before B; no
  flash modified or actual inventory implication. Host serves the opposite
  side of this generated diagnostic, not a second real stock guest.

Both flows have exact native CPU/flash/LCD baseline and displaced
reconstruction. The generated cold verifier regenerates the exact native
transaction then compares stored baseline/displaced raw bytes before
allowing native restore; rejects wrong-flow and corrupt checkpoints.
Isolated temporary browser process IndexedDB is separate from any player
save. Actual stock session handshake, generic multi-chunk receive >36
bytes, third-wave connectionless COBS/minigame and playdate ghost/planet
payloads remain unverified. Gift semantics, Lab item install, Neon-only
food/invite and actual stock in-game observations remain independently
locked.

```sh
ZIG=/path/to/zig-0.15.2 bash dev-harness/paradise-tcp-generated-cpu-build.sh /tmp/lab.bin
ZIG=/path/to/zig-0.15.2 bash dev-harness/paradise-tcp-generated-cpu-build.sh /tmp/gift.bin gift
# SHA256 lab e431126e61c51597b5c3760e2aff405aca40dcf7a2ea32a8d127c460f460859d
# SHA256 gift ac019809b7527ca7085e3e603b67d3b555ba42ef8e12d889630323d55470de1c
PARADISE_FULL_CANDIDATE=/path/to/isolated-candidate node --test dev-harness/paradise-tcp-native.test.mjs
PARADISE_FULL_CANDIDATE=/path/to/isolated-candidate python -B dev-harness/paradise-tcp-native-browser.py
```
