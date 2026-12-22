# Separate native optical fixtures: Pix, Pix Party, and Party playdate

The private test fixture accepts an exact locally authorized original Tama
Code PNG and a measured edition/revision/firmware identity. It does not
decode proprietary data or generate retail codes. Local Studio codes
do not qualify. All three receivers finish locked; camera power, DMA,
host frame presentation, or Album behavior is never evidence that the
native optical scanner recognized a code.

- **Original Pix:** The existing worker supplies a real
  `createPixVirtualCamera`/camera DMA endpoint. The isolated PNG adapter
  verifies exact image SHA-256 and bounded image dimensions, uses browser
  decode, preserves the square raster/quiet zone, supplies an owned
  192×144 RGB565 frame and always clears it after the disposable operation.
  First have an independent human observe the exact matching stock guest
  in its native Tama Code camera menu. It does not trigger the shutter or
  claim a scan automatically. The separately pinned original archived
  DMA test validates electrical copies only.
- **Pix Party optical:** The Party shipping WASM has the symbol names
  `ci_init/event/shutter/dma`, but this is not a connected Party camera.
  Actual production `tests/pix/pix-worker-engine.mjs` creates
  `camera` only for model 14, direct-ticks model 15, does not dispatch its
  shutter, and reports no camera/Album path for Party. The dedicated
  Worker dispatch regression runs the actual engine entry with a
  generated core/observer. It confirms these limits rather than
  assuming that the names or original Pix wiring are compatible.
- **Pix Party playdate—one native direction only:** [Bandai's Pix Party
  manual](https://www.bandai.com/amfile/file/download/file/149/product/1276442/#page=6)
  shows a Party host scanning the original Pix friend's code under
  PLAYDATE. This path pins separately the original sender's exact
  firmware/revision, original image and Party-host receiver, independently
  witnesses native visitor and session. Do not reverse the direction or
  claim original Pix hosts a Party. The original donor is not changed by
  this isolated one-image fixture.

Use an exact stock-authorized receiver and an independently measured
visible receipt. Reward cases require a menu occurrence zero→one→one
after fresh native cold reload→zero after exact native rollback, with
displaced save retained. For the Party playdate workflow, choose a
documented, actually observed durable native consequence independently
of the transient visitor (if none is proven, fixture remains blocked).
Require a genuine native visual receipt, not a screenshot of our UI.
Only the original route uses its camera adapter; Party must bring its
own verified camera and scanner path and must not borrow original DMA.

`node --test dev-harness/{pix-native-optical-lab,pix-party-optical-worker}.test.mjs`
executes generated tests. For browser checks, the scripts
`pix-native-optical-lab-browser.py` and
`pix-party-optical-worker-browser.py` take a working Chromium binary
via `CHROMIUM_RUN` (default `/tmp/chromium` for the Party Worker check);
neither uses stock firmware. The latter supports Linux WebKit via
`WEBKIT_RUN` and compiles, without instantiating, the exact shipped original
and Party WASM artifacts under their independent SHA-256 pins. It then runs
the actual Worker dispatch with a generated core spy; Party still routes no
camera frame/shutter. Matching module exports never prove a guest endpoint.

Still missing: exact local stock firmware/save and known-good
original optical input + native scan/receipt observations for both
editions; independent Party receiver path and valid separately measured
original Pix PLAYDATE sender for the Party-host case. No stock scan,
retail pass, unlocking or deployment follows from these tests.


## Corresponding source and next capture

The published source archive `pkg/pocketpet-v53-corresponding-source.tar.gz`
(SHA-256 `c917a5f6b0e83d189974dbe25f7e5f1059cd9a37f11d7768fe2c160752c25f4b`)
has distinct original `wat/pix_fast_bg.wat` and base
`wat/pocketpet_wasm_bg.wat`. The four `ci_*` helper bodies in those source
files are identical, not independent Party receiver evidence. The archived
`pix_i2c.rs` models calendar RTC register accesses and ticking, not a
second optical interface. `PixEdition::PixParty` in `pix.rs` distinguishes
the edition and save identity, not a Party camera. The optional standalone
RTC WAT builds explicitly target original Pix replay only. Run
`sh dev-harness/pix-optical-source-audit.sh` for the narrow source comparison.

First freeze one authorized disposable receiver at three independently
identified screens: neutral menu, photo-only mode where available, and the
exact native Tama Code scan menu. Record model, language, revision and
local firmware fingerprint, time-aligned native LCD/menu evidence, and
only read-only camera/DMA/guest time observations while transitioning in
and out of scan. Add no-code and mismatched-code controls in the same menu.
A capture signal also present in photo mode cannot identify scan mode.
For Party independently capture the actual camera/scan behavior and
identify its native peripheral before adding any frame input. A successful
stock result additionally needs one known-good authentic code with verified
provenance, the precise visible reward/guest state once, fresh reload with
the durable result, and separate exact rollback with the displaced save
kept. For a transient playdate, use a separately documented and actually
observed durable consequence if one exists; never infer a reward. Keep
raw captures, assets and baseline saves local. This work did not obtain
those authorized fixtures or add a scan-state guard.

## First-party Mission reward: local poster intake, original Pix only

Bandai's [US Mission page](https://tamagotchi-official.com/us/news/02_412/)
and [GB Mission page](https://tamagotchi-official.com/gb/news/02_412/)
explicitly invite original Pix owners to read the reward image. This is
useful as a first-party **optical reference**. Bandai's page also prohibits
unauthorized reproduction/distribution; no poster image, code payload or
copy is committed, fetched by the intake, or redistributed. The page does
not specify the underlying data format or authenticate the local bytes.
No third-party generator or reverse-engineered format is used.

A whole poster is not guaranteed to be square. The local-only
`prepareOriginalPixMissionRaster` requires the exact approved reference,
caller-reviewed full image SHA and manual square crop retaining a bright
border. It bounds PNG dimensions and bytes before decode. The border
check is only an optical crop safety check, not QR symbol validation.
The output is a 192×144 in-memory RGB565 optical frame; it cannot access
a camera, invoke the native scanner, or report recognition. Source matching
is not authenticity. Use the actual native CONNECT → DOWNLOAD screen as
the separate original Pix test destination ([Bandai original Pix manual,
connection pages](https://www.bandai.com/amfile/file/download/file/116/product/1276271/#page=3)).
The existing square-image native harness still requires independent scanner
readiness and a real guest receipt; this poster intake does not change it.

Run `python dev-harness/pix-official-mission-browser.py` for a generated
rectangular non-code image and rejection cases. For a locally approved
unaltered copy (not fetched by the harness), additionally supply
`PIX_MISSION_LOCAL_REVIEW=1`, `PIX_MISSION_POSTER=/local/path.png`,
`PIX_MISSION_IMAGE_SHA256` from independent review,
`PIX_MISSION_REFERENCE` (exact US or GB URL above), and
`PIX_MISSION_CROP='{"left":x,"top":y,"side":s,"margin":m}'` with reviewed
numeric pixel coordinates. The test prints only the outcome, not the
frame or file. No first-party image was copied into this repository or
used as positive automated evidence.

The distinct [Bandai Party manual PARTY section](https://www.bandai.com/amfile/file/download/file/149/product/1276442/#page=2)
uses the Party host's PARTY → INVITE flow and the original Pix sender's
PLAYDATE code for that specific cross-model case. Ordinary Playdate and
Gift menus are separate; a Mission poster cannot supply a live sender, and
this intake refuses all Party and live-sender roles. The actual independent
Party camera/scan boundary remains unavailable.

### Independent Sonix camera source (Dec 21; separate from shelf cores)

The public [Tamacube repository](https://github.com/maragotchi/tamacube/tree/051a652308737c4a21d20c64f2577df758bd77bb) describes Pix Party and one Sonix Pix revision as supported with user-supplied ROMs; its [camera interface](https://github.com/maragotchi/tamacube/blob/051a652308737c4a21d20c64f2577df758bd77bb/firmware/pix/pc_core/pix_machine.h) accepts 320×240 YUYV pixels. This is a separate GPL-3.0 source, not the current browser core or a license to use retail ROMs. Its camera registers/delivery are modeled in [`pix_hw.c`](https://github.com/maragotchi/tamacube/blob/051a652308737c4a21d20c64f2577df758bd77bb/firmware/pix/pc_core/pix_hw.c).

Pix/Pix Party isolation is unchanged. `dev-harness/pix-party-upstream-camera-probe.sh /path/to/tamacube` pins the exact source commit and hardware/header hashes, compiles its original camera component into a temporary local probe with a generated DMA sink/IRQ spy and discarded unrelated sections, and exercises separate power/trigger, linear two-line transfer, eight-line rearrangement, exact data bounds, completion interrupt and null-frame no-memory-write. This is a reproducible independent native component experiment, not an actual CPU or guest read, and does not copy or distribute upstream source or binaries into Tama All. No QR helper or native bypass is involved. It supplies a possible separate camera hardware model for a future Party-specific port after license review, firmware identity and active-scan acceptance; the existing shelf Party camera remains unavailable/locked rather than borrowing original Pix’s 192×144 path. The upstream timing defaults are modeled, not measured physical acceptance. Both generated optical status gates and all retail locks remain closed.

### Actual public original-Pix Mission input (local inspection only)

The [official Bandai Tamagotchi Pix Missions page](https://tamagotchi-official.com/us/news/02_412/) explicitly presents a code for owners to read with original Pix. Its linked public PNG was fetched from the official origin solely for this local optical-intake test, not bundled or uploaded. Exact fetched bytes SHA-256 `8332ea5bce4ba4174f6e308c75c06772722dfe360f0985d71cc4653338d13cc1`, dimensions 1920×1075. A visually reviewed square crop at `(1033,135)`, side 820 and bright margin 110, fits the document; the sampled quiet-zone margin was white. Chromium and Linux WebKit ran the existing `pix-official-mission-browser.py` local review path and produced the exact original-Pix 192×144 camera raster entirely offline after intake. No QR payload was decoded or saved, no actual poster or generated camera frame is distributed, no guest shutter was activated, and no stock item receipt was observed. The intake’s `sourceAuthenticityVerified` remains false (it validates bytes against the reviewed fingerprint, not a publisher signature). Do not reuse it for Pix Party or unlock either optical path. Exact locally owned retail receiver and observed native scan/menu/reload/rollback remain required.

The original local PNG presentation boundary now takes an owned native
byte view (not caller-overridable slice), captures the exact camera
method before asynchronous hash/decode, and uses that same endpoint for
frame clear on success/failure. The optical acceptance planner likewise
copies reviewed PNG and checkpoint bytes before hashing. Real generated
PNG browser regressions suspend the hash after digesting the original
image, mutate the original subclass and replace the camera method, then
verify the correct RGB565 raster and original clear endpoint. Actual
Chromium and Linux WebKit pass; optical scanner acceptance remains
unverified, and Pix Party remains a separate interface.

### Original Pix paired native optical windows

`pix-original-optical-windows.mjs` uses the exact ordinary original Pix
WASM and model 14, not Party or an RTC candidate. Each 5 ms step uses
ordinary button input and the original camera/codec adapter. The observer
does not supply media, trigger the shutter, or use special camera exports
to manipulate guest state; the normal adapter's deterministic no-input
test pattern is retained. Two independent native cores compare exact
full-save, LCD, execution cycles and ordered PWM at each window, plus
camera telemetry. The observed arm samples capture status every step and
the control only at window boundaries. Unexpected RTC wake terminates
rather than moving the guest to a new context. Stock mode requires local
authorization, an independently measured original-Pix firmware SHA and
revision plus reviewed LCD cues; no known stock fixture is bundled and
native boot by itself does not authenticate an edition.

`node --test dev-harness/pix-original-optical-windows.test.mjs` boots a
separate synthetic unencrypted Sonix load table and three Thumb
instructions in the same original native WASM. The four generated cuts
use no optical target or caller image; zero DMA is deliberately not a
scan assertion. Actual stock comparison still requires operator-reviewed
idle, photo, exact scan, and cancel routes/fingerprints and a separate
authentic receiver transaction.

### Original Pix actual generated CPU DMA receiver

`pix-original-generated-cpu-dma.mjs` uses only the separately pinned
ordinary original Pix browser core (not Pix Party). Generated Thumb
instructions configure CAP and CSC source/output busy, set an actual
native SRAM destination, poll guest-visible DMA completion, and copy
each of two successive 3072-byte RGB565 blocks into disjoint native SRAM
areas. Native CPU and DMA, not host direct SRAM writes, supply 6144 exact
bytes. The guest disables CAP after completing both blocks. The run
starts at native cycle 0/PC32 and ends at cycle 1440002/PC124. The native
serialized state, LCD, PC and cycles compare byte-for-byte across fresh
restores of baseline/terminal, rollback and retained displaced state.
A designated one-bit corruption in the second block reaches native CPU
SRAM and fails the original expected bytes. No-frame control transfers
only the existing deterministic internal bars, never a webcam image.
Clearing a generated frame while DMA is busy does not confer a quiet
boundary: checkpoint refuses, cancellation discards and rebuilds the
baseline. No images/ROMs/saves can be supplied by callers, and no camera
permission or shutter operation occurs. No retail optical scanner,
Tama Code identity, in-game item or playdate receipt is proven.
 
Run `node --test dev-harness/pix-original-generated-cpu-dma.test.mjs`
(5 tests) and `python -B dev-harness/pix-original-generated-cpu-dma-browser.py`
(actual Chromium/Linux WebKit, 4 cases each). These are strictly generated
diagnostics and do not change the shipping camera/worker or transfer locks.

A separate opt-in `proveOriginalPixGeneratedFullFrame` diagnostic uses a
compact Thumb loop for all 18 successive 192×8 blocks (192×144 RGB565,
55,296 bytes). The guest owns the loop count and contiguous RAM cursor;
the host camera merely services the ordinary DMA endpoint. The terminal
PC is 94 and native cycle is 9,120,017; all 18 transfers complete in
order and the CAP engine disables itself. Generated pattern RAM SHA
`7c3a82bb0a79b6fe1d49186e4427141c94ea92bb24cc1dcbae841513b60c1c55`,
same as the source. Fresh serialized guest state, LCD, cycle and PC,
native copied RAM, baseline rollback and retained displaced state are
exact. Invalid caller firmware/frame, unapproved local reference and
wrong content SHA refuse. The optional authorized local optical review
uses only the previous exact privately reviewed official Mission RGB565
frame SHA-256 `ee5157220053b8ae1fa980015572a62eeaae48f819ab032be3a8848ccd3d2b2c`.
All 55,296 guest CPU-copied bytes match that hash, not just host DMA.
No frame/input is bundled or fetched by the harness. To produce a
private raw native RAM output only for independent local optical decoding:
```
PIX_PRIVATE_REF_APPROVED=1 \
PIX_PRIVATE_REF_RGB565=/absolute/reviewed-local.rgb565le \
PIX_PRIVATE_NATIVE_RGB565=/absolute/new-native-output.rgb565le \
node dev-harness/pix-original-private-optical-reference.mjs
```
Output must not already exist, is created mode 0600, and should not be
published. The opt-in browser test needs the same authorization/source
environment variables (not an output). This verifies optical **pixel
fidelity in actual generated CPU RAM**, not stock QR scanner recognition,
guest reward, or firmware acceptance. No pixel/image/payload is committed,
no camera access or shutter operation occurs, and every stock gate remains
locked. The normal Node suite is now 7/7; the standard Chromium and Linux
WebKit browser suite covers 5 cases each plus the optional approved
private reference exercised separately.
