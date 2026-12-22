# P's native IR download: one reviewed JPEG meal

This fixture never exercises Deco Pierce. Select a known-good **P's IR
meal JPEG** that actually arrived via an independently witnessed physical
receive, and record the exact source label, native meal display name,
download SHA-256, stored record ID, and measured P's firmware SHA-256 plus
revision. Inspect the original JPEG/trailing TAMAGO boundary and exact
0x81 / 0x02 / 0x01 route. The existing parser is sourced to upstream
[tamaemu tools/dlc.c](https://github.com/GMMan/tamaemu/blob/7a068d0dc8a19cb72b5d3b62e1a20dc7e0bf6ce9/tools/dlc.c)
as documented in the parser; the generated route test is separately pinned in
`ps-dlc-placement-lab-test.sh`. A checksum/JPEG/download label is not stock
provenance or native transfer proof. Raw or heuristic/fallback containers
are deliberately out of scope.

The lab directly runs the pinned original `TC_IRLINK` peripheral fixture
before admitting the stock acceptance workflow. That WASM is built from
the verified Color archive with actual S1C33 `tc_ir_setup`,
`periph_read8/periph_write` and guest-cycle timing/callbacks in a separate
reactor. It verifies RX arm, timing, P's session gate and teardown, but
exports only the test entry, not a full game guest or receive bridge.
`normal-color/color-core.wasm` exports normal firmware/checkpoint/tick
operations, **no** IR ingress/egress or wire exports. The current native
generated P's CCP1 placement proved one test-only flash sector and rollback;
it must never be substituted for native IR.

The browser-compatible runner requires the independently reviewed exact
sender/receiver capture for that JPEG and firmware and a native P's receive
adapter (absent in the shipped wrapper). Use only normal guest controls,
a fresh authorized local disposable receiver, and observe absent→one
matching meal in its native menu, still present after fresh cold reload,
then absent after restoring the exact baseline into another fresh guest
while independently retaining the displaced checkpoint. Do not feed the
meal before verifying persistence. Do not publish the trace, ROM,
download, save or any other stock material. Receipts never certify
themselves or unlock the feature.

`node --test dev-harness/ps-ir-download-lab.test.mjs` uses real pinned
archived timing WASM and generated acceptance inputs. Actual blocker:
a peer-capable isolated P's browser core with verified IR receive/send
hooks, and authorized per-revision P's firmware/save plus original
known-good matched meal JPEG and complete independently reviewed
physical IR handshake/receipt trace. Neither the generated native
timing fixture nor the local flash planner supplies these.

No actual download or guest pass is claimed.
