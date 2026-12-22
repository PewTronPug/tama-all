# Tama-Go isolated original figure bus adapter

The original archived T7 implements figure presence on Port A, power,
CS, cached ROM and the guest FIFO. `t7-figure-slot-adapter.inc` adds a
private host adapter to precisely that archived C translation unit. It
owns an opaque copy of the caller-supplied data, enforces an exact
expected slot revision, rejects Friends, and only changes media with CS
deasserted, FIFO drained, figure power off and trace inactive. It never
changes the original guest IO implementation. The adapter is compiled
only by the test, not by the browser production runtime. Generated test
data and figure type are not retail cartridge identity.

`bash dev-harness/t7-figure-slot-adapter-test.sh` compiles the exact
pinned source with GCC/UBSan, exercises presence/power, actual guest
SPI low/high edges and bytes, stale revisions, caller buffer mutation,
FIFO in-flight veto and isolated clean ejection. The existing entire
checkpoint quiet predicate remains unchanged: an attached figure is
**not checkpointable**, even when the bus is idle. Never permit
save/RTC capture by weakening that constraint. Freshly ejected quiet
state and a newly asserted CS are both explicitly tested.

Retail acceptance needs independently reviewed actual authorized
Tama-Go firmware and stock save, one exact figure/media identity and
observed matching native Figure menu effect. The original
[Bandai Tama-Go and figure instruction scans](https://www.tapatalk.com/groups/tamazone/scans-of-original-instruction-manuals-t14836-s45.html)
provide the attachment context; they don't supply an independently
matched cartridge/media dump or stock proof. The shipped public
`t7-local.wasm` has no figure/spi setter exports; a separately
compiled isolated firmware-capable browser wrapper is still needed.
For an authentic acceptance run, attach only at a measured quiet
edge, observe native menu content, eject safely before saving, perform
cold reload from a disposable checkpoint and reattach the exact
reviewed figure; only claim effects that actually persist or return
by design. Preserve the displaced native checkpoint and restore the
exact prior baseline separately. No generic T7/Friends assumption,
figure product-ID guesses or stock credit. No files distributed.

### Isolated browser ABI now available

The new independent browser build
`ZIG=/path/to/zig-0.15.2 bash dev-harness/t7-figure-browser-build.sh /absolute/output.wasm`
adds the exact adapter to a private copy of the original supported T7
sidecar. Two byte-identical builds produced
`be3e56a6d62e9ef2ce11825091b41b03e2c476822684e761c831079bfd158d2e`,
pinned before compilation, with no imports. Browser constructors bind
original native Tama-Go only, then require exact reviewed media, firmware
and capture fingerprints; no attached replacements are exposed to
browser callers. Native capture still fails while mounted. Ejection
must be physically quiet under the actual compiled ABI; fresh native
restore admits exact T7P1 with the ejected baseline.

Run `node --test dev-harness/t7-figure-browser-runtime.test.mjs` and
`python dev-harness/t7-figure-browser-runtime-browser.py`. In generated
Node and Chromium runs the actual isolated WASM inserted media, refused
replacement/checkpoint while mounted, ejected and recaptured exact
cold T7P1. The genuine private browser host setter prerequisite is now
available; no authentic cartridge menu effect or retail pair was
tested. Remaining: authorized exact original stock media + cartridge
capture and per-edition firmware/menu/reload/rollback. Production assets
have not changed.

### Separate generated lifecycle/rollback probe

```sh
T7_FIGURE_GENERATED_TEST=1 bash dev-harness/t7-figure-browser-build.sh /tmp/t7-figure-lifecycle.wasm
node dev-harness/t7-figure-lifecycle-test.mjs /tmp/t7-figure-lifecycle.wasm
```

This opt-in probe executes actual original SPI MMIO at the browser
sidecar boundary with a generated image/figure. Unopened native slot,
invalid figure, stale revision, selected chip, unread SPI receive data
even after chip-select goes high, and powered slot are refused. Failed
ejections do not change the revision. Only after draining RX and clearing
power does ejection pass and allow checkpoints. Both the pristine and
post-ejection T7P1 snapshots restore and recapture exactly in separate
instances of the unchanged pinned private native runtime (the two snapshots
need not equal one another). Closing while insertion's digest is pending
cancels it and blocks all later operations. The probe binary is not a
pinned runtime and is not shipped or cached. No actual figure pack,
stock game or physical acceptance is inferred.
