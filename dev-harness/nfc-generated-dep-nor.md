# Generated actual native 4U / 4U+ NFC-DEP to NOR diagnostic

**SYNTHETIC TEST ONLY.** No real Touch Card, NFC radio, retail download,
stock ROM, user checkpoint, menu or actual item installation. No lock
clearance or public production writer. This deliberately uses the
previous fixed non-Tama MIME virtual phone and the stricter mode6
disposable native PN512 capture ABI; no direct guest probe exports.

Separate native binaries:
- Original 4U, 4UQ1: SHA-256
  `45f202550ad5c265258970598a5c812c11ce95213ee80ebf7b3c9f999f990247`.
- 4U+, CCP1: SHA-256
  `361d4a3d61413db55a4a34a90149f982374002e2a02dfb574fda1338716bf653`.
- Fixed virtual phone software:
  `78ef014ae8cf25260774c6aea52f1766b9ff2e4b893dc546e0d5a7cf58f3ca59`.

Both lanes retain different generated immutable ROMs and native
checkpoint formats. Exact generated ROM hashes:
4U `502c8b58fe19124abbc8525ed277357cd4e5eea09846518dbbdfe9f314aa5a02`;
4U+ `a360aafcc8c90f3cdfc3669a7b825c8ae9909a74a2be7732a478515c2f93c4dd`.
Reference entire raw nine-response stream hashes:
4U `1fedcc3b4f1b6d0f237b6c0ed771162a3982be197e92681d6459f8b8986697a1`;
4U+ `56887db5f23ad3bbd00710dfe2ba3b16cc57057f8b94fef81db596f86c1dd482`.
The immutable reference is generated from a separate exact pinned
phone instance before boot; only the actual native-received bytes
in SRAM feed the subsequent copy and NOR routine.

## Actual native execution

- At cycle600 each generated native CPU is at physical A-button wait,
  quiet, zero SRAM receive/staging/readback and zero live NOR overlays.
- The actual S1C33 CPU drives original UART PN512 MMIO across all
  nine previous Type-A / DEP / LLCP / SNEP generated interactions.
  Mode6 native counters prove nine fully consumed responses and445
  actual receive bytes, including both 134-byte CRC-inclusive frames.
  All nine native IRQ witnesses are 96. The transport enforces the
  virtual phone response at exact9000 delay, no early or duplicate
  delivery. It detaches before explicit NOR approval.
- The guest CPU itself compares all445 received bytes against the
  immutable generated reference using native postincrement byte loads,
  native register compare and branch. Only after all bytes match does
  it copy the **actual native-received** 300-byte non-Tama payload from
  three separate radio frame spans to RAM at0x1800. It separately
  copies the flash-program routine to RAM0x1000 and waits for native
  B. Native validation marker161, PC33558716, cycle619804. Both native
  live and committed NOR are still unchanged; readback RAM is empty.
- Explicit B executes original native RAM NOR AA/55/A0 programming
  sequence on generated 4U offset0x5b0000 or 4U+ offset0x5c0000.
  These offsets are separate synthetic lanes, never assumed stock
  allowlists. Every readback byte is loaded by the native CPU from
  actual NOR into disjoint RAM0xb00. No instruction fetch or input
  read from flash during programming. Terminal cycle626409,
  PC4180, native marker162, exactly300 bytes programmed and read back.
  Native overlay exactly one sector, other bytes unchanged FF.
  CCP1 checks the actual serialized Emu Overlay base/count array
  (offset6472 within CPU state) in addition to sector index0.
  4UQ1 checks its own 4UF4 native overlay address and count.
  **Live native overlay, not yet committed backing flash.**
  Readback SHA-256
  `ac719499ce0478fd0b3c3ad1f9fc2603caa3bbbc654f80d432c212057bf1f832`.
  Six checkpoint attempts while native flash busy refuse.

## Independent negative cases, both families

- Designated corrupted turn6 payload byte arrives with valid modeled
  frame CRC; actual guest exact byte validator rejects marker225,
  PC33558610, cycle617404. Staging and readback remain zero, native
  NOR unchanged and no programming admitted. Guest payload SHA
  `86baf5493dfca652df4909c944badfdf930f397f6cdf301b2ef15b1a9835fee5`.
- Cancel during long receive: actual native consumed129 bytes at
  cycle217804; active checkpoint refused, abort quarantines. The
  program has not reached copy/approval/NOR path. The discarded
  active state is deliberately not inspected through a bypassed
  checkpoint; fresh baseline exact with zero overlay.
- Cancel at validated B wait: actual payload staged, no native NOR
  overlay and no write permitted. Detached pre-write state can be
  exactly reconstructed; original baseline rollback exact.
- Cancel during native NOR: actual live overlay contains3 non-FF
  changed bytes at cycle619896, two native busy checkpoint refusals,
  incomplete guest discarded; fresh original baseline exact with
  zero overlay. Report partial mutation honestly, not successful
  install or a retained incomplete transfer.

Exact fresh native checkpoint, LCD, cycles and PC verify terminal
and rollback/displaced retention. Browser-only cold fixture exports
only privately generated exact baseline/displaced copies. Cold
verifier independently recomputes the same fixed generated program
and complete native proof, demands byte-for-byte matching of both
supplied snapshots before giving either to native restore, then
independently restores both. Mixed model, swapped and byte-corrupted
snapshots refuse. No arbitrary firmware, payload, checkpoint or
caller transport accepted; strict mode6 pins. The browser tests use
a dedicated disposable IndexedDB database under a temporary local
origin/profile, close browser completely, reopen its profile and
verify the durable generated-only checkpoints. No production save
storage touched.

Commands:
```sh
node --test dev-harness/nfc-generated-dep-nor.test.mjs
python -B dev-harness/nfc-generated-dep-nor-browser.py
```

Physical NFC/card/app captures, authorized stock 4U and 4U+ firmware
and separate native menu acceptance/reload/rollback remain required.
Desktop Chromium/Linux WebKit are not physical iPhone Safari. No
stock transfer lift.

Executed final regression: Node25/25 (new13/13 plus existing native
NFC CPU and independent native NOR/slot tests). Both actual Chromium
desktop and Linux WebKit: 10/10 native cases, each with two separate
true cold close/reopen family checks and corrupted checkpoint
refusals. Exact durable snapshot SHA-256 pairs, baseline then
programmed-displaced:
- 4U (98,152 /106,344 bytes):
  `de88990083937960d919265a1f216b1c6bb87f72bf072b94938781675b417a4d`
  / `c2efb3a1149383b2d9b17135cbcee76df887b307b8f2c4a03d6b6d698d1319e8`.
- 4U+ (98,128 /106,324 bytes):
  `8437e567e16e852f3f663b65994288fb5310f2f06fbdd718f1c3490ccb5c2a7a`
  / `63740b4458419ebcf56286fbbe804350e3ce343a273c8062965dff5c1e78b5ec`.
