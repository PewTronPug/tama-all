# Plus Color native GPIO IR acceptance

[Bandai's iD L manual](https://toy.bandai.co.jp/manuals/files/4543112698575.pdf#page=10)
documents Plus Color as a distinct native communication route. It does not
document a compatible Home Deka item packet, on-wire timing, or a universal
IR file. This fixture requires a real observed Plus Color transfer/menu
entry from a matched authorized source; it does not assume a given
Home Deka reward, balance transfer or that a passcode is an IR payload.

Actual approved archived `tc_periph.c` Plus Color profile reads
idle-high GPIO at `0x300380` bit 5; the original implementation lacks
an external pulse source at that sample. The separate pinned original
source WASM test exercises generated low/high edges at absolute guest
cycles and preserves non-IR input bits, not a guest-recognized packet.
No iD/iD L UART, PN512, or read of a crypto/protected loader participates.
The shipped Color browser runtime has no IR GPIO edge-insertion port.
The actual hardware adapter needs edge input modeled and timed from
the original measured physical source, not guessed symbols.

Keep one exact local 4 MiB Plus Color bank, no iD substitute, measured
firmware/revision and opaque physical source trace with exact item/menu
observations. Full CCP1 snapshots are validated through the existing
Plus Color native exporter without delivery to file, including exact
fresh-recaptured baseline after rollback. Keep the displaced native
checkpoint independently; use separate disposable cold/rollback guests.
Native menu evidence must be zero→one→one after cold reload→zero after
rollback. No payload categories, carrier or alternate write guesses.

Run `node --test dev-harness/plus-color-ir-lab.test.mjs` for the actual
archived timing WASM and generated acceptance boundaries only. Real
stock remains blocked on a matched legitimate physical sender/receiver
capture, a stock-capable Plus Color GPIO edge input bridge and the exact
disposable firmware/save with independent menu/reload/rollback
observations. No stock results or control locks changed.

### Exact isolated browser pulse endpoint now available

`bash dev-harness/plus-color-gpio-browser-build.sh /absolute/plus.wasm`
with official Zig 0.15.2 builds a full Plus Color-only candidate. Two
fresh builds match SHA-256
`9b111c7906119815374c07acfc703652ceb633bccf2f9c4315fdba3f6458a35f`
and have zero imports. The private JS wrapper pins it, binds exact raw
4 MiB firmware digest before native startup, and exposes only Plus
Color model 15's original GPIO input sample at the exact port/bit.
Supply a bounded explicit measured schedule in absolute guest cycles.
Require alternating levels with the original idle-high state and no
stale or concurrent pulse sequence. Intermediate button/strap bits
remain original. Two or more pulse edges passed without a guest sample
cause discard-required, not a false successful transmission; no capture
or restore while a schedule is pending or discarded. No added output
endpoint, stock frame decoder or installed player changes.

`node --test dev-harness/plus-color-gpio-browser-runtime.test.mjs` and
`python dev-harness/plus-color-gpio-browser-runtime-browser.py` exercise
the actual isolated production-shaped WASM with generated firmware.
For the source-only generated test probe (not admitted by the wrapper):
```sh
PLUS_GENERATED_TEST=1 bash dev-harness/plus-color-gpio-browser-build.sh /tmp/plus-gpio-probe.wasm
node dev-harness/plus-color-gpio-browser-probe-test.mjs /tmp/plus-gpio-probe.wasm
```
The probe drives actual original native GPIO sample at edges, does
not touch foreign input bits, detects an unsampled pulse, and confirms
full generated 98,128-byte CCP1 matches a cold recapture in the
isolated browser candidate and unchanged shipped Plus Color core.

The previously missing opt-in browser **input** path now exists.
Still require exact lawful per-revision native receiver/sender
capture and physical edge measurement plus observed stock menu,
cold restore, displaced retention and exact rollback. Neither
works-in-game nor bidirectional real IR is claimed.

### Reviewed native GPIO replay operator

The Dev Harness's reviewed-capture selector now has a distinct Plus Color
GPIO option: exact 4 MiB firmware, exact same-family CCP1 baseline,
independent firmware/baseline/capture SHA-256 and review revision. The JSON
schema is `pluscolor-measured-gpio-receive-v1` with model `pluscolor`,
format `CCP1`, firmwareSha256, baselineSha256 and ordered steps. Each
step has `at` relative to the baseline cycle. `tick` has amountUs and
measured after-cycle; `keys` has mask; `edges` has alternating low/high
absolute-relative cycle edges (2–32); `drained` must match observed count.
Each scheduled group must actually be sampled by the original CPU at
the GPIO port. Unobserved pulse groups, wrong geometry, canceled replay,
or timing mismatch discard; fresh native restore and baseline rollback
must match exact bytes. Receipts report no RF/stock/menu/browser-cold
proof. No TX implementation or inferred Home Deka packet is claimed.

`node --test dev-harness/plus-color-gpio-stock-replay.test.mjs` exercises
real original Plus Color CPU negative receive and tiny generated polling
program positive receive. The latter samples two measured GPIO edges,
produces exact same-family fresh CCP1 and exact rollback. Generated
UI runs use the explicit synthetic mode. Both the 4 MiB iD and Plus Color
UI paths are tested by `python -B dev-harness/id-plus-stock-browser.py`.
Stock firmware, independently measured physical sender and receiver
timing, and native menu and cold browser recovery proof remain required.

### Generated CPU synthetic-width waveform receiver

`proveGeneratedPlusColorGpioPacket({binary,fault})` boots a fixed generated
4 MiB Plus Color CPU program on the exact pinned receiver build. No
caller firmware, stock payload, or transmitter is admitted. The program
polls original GPIO `0x300380` bit 5, counts the low-loop duration, compares
a fixed synthetic threshold, and packs bits using the actual CPU ALU and
A0RAM stores. For this **synthetic diagnostic only**, short/long pulses are
1,000/3,000 guest cycles with 1,200-cycle high gaps. These values are
not inferred from real IR, Home Deka, or a physical carrier.

Two groups of 32 alternating native sampled edges reconstruct four
bytes A5 3C 81 6E in actual guest RAM. Baseline is 400 native cycles,
PC 12583992; terminal 99,200 cycles, PC 12585102. The two groups take
126 and 121 slices of 20µs, respectively. The actual pinned CCP1 native
state, CPU and LCD restore byte-exact into fresh guests while retaining
the displaced terminal and restoring the independent pre-waveform
baseline. Flash overlay counts stay zero. A real partial cancel after
one sampled low edge, two unsampled edges, and a mutated pulse width
are refused; the latter is confirmed by an actual changed CPU RAM byte,
not merely a host checksum. Every fault returns to exact baseline in a
fresh native instance.

```sh
node --test dev-harness/plus-color-generated-gpio-packet.test.mjs dev-harness/plus-color-gpio-browser-runtime.test.mjs
CHROMIUM_RUN=/path/to/chrome-headless-shell timeout 120 python -B dev-harness/plus-color-generated-gpio-packet-browser.py
```

Receiver-only generated proof; no native TX path or retail transfer
acceptance. No stock gate changes.
