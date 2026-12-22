# Original iD generated native Photo Studio IR -> NOR

**SYNTHETIC TEST ONLY.** Distinct original 4MiB native S1C33 candidate
SHA `11862b6983d69f1a661fa5af54ade51a7eed7b871c7efb7b12faee04b32345a7`.
Not public 8MiB iD, iD L, actual stock IR, actual photo asset or retail
Photo Studio acceptance. No Movie format invented.

The generated native CPU receives256 bytes through original iD UART,
validates the earlier documented raw TAMAGO photo tuple 02/03/01
(dress) or02/03/02 (background), original iD empty ID and length with
native additive checksum, then independently compares the full256
native-received bytes against its immutable fixed generated reference.
Native marker161, UART receipt, cycle464384, PC12584420 before explicit
native B. Entire original 4MiB NOR unchanged before approval.

B executes AMD NOR unlock/program from RAM, taking input from actual
received SRAM, not the immutable reference. Separate synthetic scratch
offsets0x3f0000 (dress) or0x3ee000 (background); not stock save layouts.
Native terminal470531/PC4180, exact256 native readback bytes in
disjoint SRAM. Full 4MiB native NOR compared against generated original
plus only that exact record at the selected scratch address. Both
SHA-256 record/readback:
- Dress `b532345d7e7e7f5756b4ecf12c126b9736f7e1000b5bebc482e1d3afbd5a2b5d`.
- Backdrop `357117a0a1149f2e19c59595b1b7d2508bc38b6a965cf6c62c0e0bd7e3830548`.

Seven busy native checkpoint refusals. Exact fresh native 4MiB NOR,
opaque same-build CPU checkpoint and unchanged generated LCD recapture;
baseline rollback and displaced native result retained. No raw
checkpoint exported or accepted. Original iD source/candidate unchanged.

Wrong checksum marker225, wrong category/foreign layout/wrong
length marker226 and altered body with recomputed valid checksum
marker227 all reject before native programming, with native NOR
unchanged. Cancel with pending129th UART byte quarantines; truncated
128-byte receive stays incomplete. Cancel at validated B wait leaves
entire NOR unchanged. Cancel during real native NOR records25 actual
changed bytes at cycle465189, nine rejected busy checkpoint attempts,
then discards partial guest and restores exact prior baseline.

`node --test dev-harness/id-generated-photo-nor.test.mjs`;
`python -B dev-harness/id-generated-photo-nor-browser.py`.
No authorized stock firmware, native menu acceptance, real physical
IR capture, browser cold persistence or physical iPhone proof. All
stock locks held.

### Independent persistent-process recovery

`generatedOriginalIdPhotoNorColdFixture` accepts only the pinned native
executable and a fixed generated outfit/backdrop category. It stores the
actual generated native CPU and 4 MiB flash checkpoints for baseline and
displaced state, not a public or stock save format. On reopen,
`verifyGeneratedOriginalIdPhotoNorCold` copies the persisted bytes, freshly
executes the exact fixed UART → native validator → native B → NOR program,
and checks both checkpoint byte arrays before any private token can be
created. It instantiates a new original native CPU for displaced and
baseline, recaptures CPU/flash/LCD byte-for-byte, and rejects cross-category
and tampered checkpoints. Native token and owned bytes are wiped after use.
The test explicitly closes and relaunches a persistent browser process
against the same isolated test IndexedDB. This is not shipped 8 MiB iD,
a stock download or in-game menu acceptance.

```sh
node --test dev-harness/id-generated-photo-nor.test.mjs
python -B dev-harness/id-generated-photo-nor-cold-browser.py
```
