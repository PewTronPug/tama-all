# iD L IR meal acceptance (separate from standard iD and P's)

The pinned original [GPL iD L route](https://github.com/maragotchi/tamaemu/blob/7a068d0dc8a19cb72b5d3b62e1a20dc7e0bf6ce9/tools/dlc.c)
uses type `0x81`, category `0x02` at offset `0x50`, flag `0x01`.
Original iD uses different group routing/category offset `0x4f`;
reject original-iD data and exclusive photo/movie materials. P's meal
can share the numeric triple, so type/flag/checksum cannot distinguish
provenance; admission additionally requires a separately reviewed
iD L original capture and source digest, known-good exact iD L source
file, expected revision and actual native model identity. No assumed
standard/Princess Spacy/Anniversary/English interchangeability.

The acceptance preflight runs the exact existing pinned `TC_IRLINK`
archived native timing WASM before stock admission: actual S1C33 MMIO,
armed RX, TX-ready pacing, overrun and teardown. This reactor is a
test-only hardware model, not a stock guest. The shipped Color core
has no IR input/output exports. Separate iD L generated CCP1 writer
tests prove an isolated one-sector placement/reload/rollback, not
a native IR receive session; do not reuse their save/writer as input
or substitute the P’s offset/adapter.

For acceptance use the exact known-good original iD L JPEG meal,
its independently reviewed native receiver capture, one authorized
disposable stock receiver on the exact firmware revision, and a real
native IR receiver endpoint implemented from that source. Observe
zero→one matching native meal, once after fresh cold load, then zero
after exact baseline rollback into another fresh guest while retaining
the displaced native save. No borrowed captures, alternate flash
writer or format guessed. All assets, firmware and checkpoints stay
local and are not distributed. Runner always requires independent
retail review and cannot unlock.

`node --test dev-harness/idl-ir-download-lab.test.mjs` tests the actual
archived timing plus generated route/evidence only. Missing blocker:
real iD L browser receiver ABI and authorized exact stock/source/
capture/menu evidence per revision.
