# Tama All Companion · Phase 0 and Batch A

Staged against public main aad96c048966c72053716834d243ce07a36750f0.
Apply the included patch at the repository root. Real guest transfers are
locked for each device. This patch does not change a single emulator binary,
checkpoint format, keyring, RTC logic, camera pipeline, or Meets Studio writer.

- Shared workspace entry mounted in the normal player and standalone Pix/Pix
  Party paths. Kids workspace behavior is left unchanged.
- P’s Pocket Designer has seven original 8×8 templates including food
  toppings, two colors, patterns, local designs, a simulated point shop,
  two pattern games, and five virtual Pierce selections. Slot replacements
  require confirmation and cannot write to the game.
- P1/P2 archive references and notes are read-only with respect to the guest.
  At the end of Batch A, 12 workspaces were registered and gated; their
  device-specific work continues in subsequent batches.
- Drafts, notes, points, slot selection and receipts use a dedicated IndexedDB
  database, scoped by model and current ROM record (or draft scope).
- Companion JSON backups are not pet backups. Restore requires matching scope,
  shows counts before write, supports undo, and rejects concurrent edits.
  For the pet, the untouched existing Save & backups controls still apply.
- Parsed/staged/simulated receipts are never guest acceptance or reload proof.

Tests:
    node --test companion/transfer.test.mjs
    npm install --prefix /tmp/companion-dev --no-audit --no-fund fake-indexeddb linkedom
    NODE_PATH=/tmp/companion-dev/node_modules node --test companion/*.test.mjs

No test dependencies are needed at runtime. Linux WPE WebKit at 390 px and 1024 px passed the browser smoke (normal P’s save/reload, Gen 2 archive, Pix and Pix Party mounts). Run python companion/browser-smoke.py with Playwright WebKit installed, or set WEBKIT_RUN to the WPE launcher. These and DOM/IndexedDB fixtures do not
replace a real Safari layout and emulator regression pass. ROMs are not
included or needed for these fixtures.

## Batch B · local My Lab and Atelier

- Paradise: four original 8×8 toy/deco templates, two-color editing, a
  local design shelf, research notes, an event catalog preview, and eleven
  simplified local challenges. Rewards are Companion materials, not guest
  Gotchi Points. JSON previews accept only bounded `tama-all-paradise-lab-v1`
  metadata (32 KB max; no paths, bytes, saves, or asset execution).
  Research logs are notes, not a native gene reader or simulator.
- iD and iD L: separate storage and Atelier allowlists (10 and 7 rooms),
  two-color local previews/shelves and five simplified Station challenges.
  Photo dress, photo background, and movie are rejected for iD L, including
  backup restore. Native IR file import/installation needs model-specific
  samples and stock receiver proof.
- Paradise gift, playdate, Send Food, and Lab Invite are not enabled.
  Paradise needs isolated stock UART receipts with a reload, and gift/playdate
  are separate gates. Food and Lab Invite require Neon-specific fixtures.
- Local tests: 10 passed. Linux WPE WebKit at 390 and 1024 checked all three
  normal shelf paths, native shell navigation, Paradise local craft/job/preview
  and iD L category rejection in the UI. Browser smoke disables service workers;
  service-worker upgrade and physical iPhone Safari are not certified.

## Batch C · 4U-family and Meets/On

- 4U and 4U+ have independent Companion-only card lists, pack allowlists
  and IndexedDB scopes. Native 4UQ1 and CCP1 checkpoints are untouched.
  Touch Spots count local taps toward 1,000, award Bingo every three taps
  for up to four cards per browser-local day, and include simplified
  Gachapon and Slots rewards. Slots odds are simulated, not stock math.
  Friend profiles, fortunes, dress-up, gifting and proposal previews are
  local-only. Pack Manager checks versioned JSON manifests, not native
  app/download binaries. Physical NFC delivery still needs edition-specific
  accept/receipt/reload fixtures.
- Meets Station / App Park adds four original seasonal visit previews
  and seven filterable presets. It is appended without replacing any
  existing Studio tab or changing Star Trail, saver, or direct writers.
  These are not recovered historical files. No BLE or novel guest writes.
- Thirteen automated tests cover earlier scopes plus pack/ledger edition
  rejection, Bingo cap, milestone and calendar rules, and Station previews.
  Run the updated browser-smoke.py in Linux WPE with Playwright.

## Batch D · Smart and Pix/Pix Party

- Smart: three original Companion card previews, active slot, confirmation
  before replacement, and two original local Station event previews. This does
  not parse physical card dumps or load DLC. Guest acceptance and persistence
  need a stock card/edition fixture; NOR and RTC are untouched.
- Pix and Pix Party: original item and invitation previews, scoped local code
  library, pasted-code validation and QR PNG export. The QR contains only
  public Tama All preview text, never ROM/save/key data. Party-only previews
  are excluded on Pix; modeled cross-edition invites only run Party → Pix.
  The existing camera and Album remain unchanged. Genuine Tama Codes and
  direct camera injection are locked pending stock scans and reload evidence.
- The browser QR encoder is vendored from
  https://github.com/kazuhikoarase/qrcode-generator, npm 2.0.4, MIT.
  See companion/vendor/qrcode-generator.LICENSE. No CDN or calls at runtime.
- Sixteen automated tests include model/direction validation, invalid
  QR namespace rejection, QR matrix generation and Smart replacement checks.

## Batch E · Home Deka, Tama-Go, Friends and Classic Archive

- Plus Color: independent Home Deka bank, simulated Double-or-Skull,
  and four market products. The Bandai product reference is linked; native
  IR, guest currency and stock unlock codes are not supplied.
- Tama-Go: three original figure previews, confirmed local slot replacement,
  and three one-time **Tama All** reward codes. No legacy TamaTown login/logout
  or guest figure ROM handling.
- Friends: a local Dream Town catalog and practice rewards plus jewelry,
  message, and playdate previews. No 4U adapter, automatic guest balance
  transfers, or wire-level Bump. The original Bandai manual documents
  Friends-only Bump and messages up to 24 characters.
- P1 and P2: separate manufacturer growth charts, game references, and a
  manual notebook for stage, day/age, weight and reported care misses. The
  feature does not infer thresholds or load observations from a pet save.

## Verification and remaining gates

- All 15 requested workspaces now have a usable local panel. This is a
  first local-only release candidate, not parity with the accessory hardware.
  Twenty automated tests, including failed cross-family paths and local
  backup/restore, pass. A clean apply is checked against aad96c0.
- No guest pathways are enabled by the Companion patch. The app shell
  adds the workspace mount; the stock RTC, save formats, keyring, Pix camera,
  Star Trail and core binaries are unchanged. Stock-ROM exercise and physical
  iPhone Safari are separate from no-ROM Linux WebKit smoke tests.
- Paradise guest gift and playdate each need isolated UART acceptance/reload
  evidence; Send Food and Lab Invite additionally need Neon-specific proof.
- iD, iD L, P’s, Plus Color each need matching IR samples plus receiver and
  reload evidence. P’s Pierce needs a separate fixture. No unverified
  catalog, photo/movie or save offsets are assumed.
- Separate 4U and 4U+ NFC captures and persistence fixtures are required.
  Friends Bump needs a separate peer capture; matches do not imply safe
  interoperability between 4U and Friends. Preset previews can be used now.
- Meets/On Station does not call the existing edition-specific writer and
  adds no BLE. Smart needs a model-specific card slot/flash fixture;
  Tama-Go needs a stock figure slot interface and fixture.
- Pix and Pix Party need documented stock/hardware-accepted code samples
  for each category/direction before a verified creator or scanner action.
  Local QR alone is not evidence. No generated TamaTown/official codes.
- P1 and P2 have no guest transfer gate: no ports are invented.
- Current games, creator profiles and catalogs are intentionally simplified.
  Not implemented as faithful features: native kiosk/slot imports, Paradise
  gene simulator, exact game recreations and reward rules, complete historical
  catalog archives, official Tama Codes, or registered-device transfer.

## Post-RC local refinements

- Paradise Egg Study combines two palette choices into deterministic 8×8
  patterns (spots, stripe and waves), with four selectable planet labels.
  Research records remain on a separate local shelf. This toy model is not
  a reproduction of stock gene rules or character outcomes.
- P’s Station Packs shows two original catalog previews and accepts metadata
  manifests under 8 KiB, up to 24 entries. Accepts canonical JSON values
  with optional whitespace; rejects ambiguous keys, foreign targets, binary
  or URL extras, and duplicate IDs. Example header:
  `{"namespace":"tama-all-ps-pack-v1","target":"ps","title":"Studio","entries":[{"id":"ribbon","kind":"accessory","title":"Ribbon"}]}`.
  No native IR decoding or guest installation.
- Both use existing per-model local storage and backup envelopes without
  changing game saves or giving any preview a guest acceptance receipt.
- Total automated tests: 22. Browser smoke includes local egg creation and
  a retained P’s pack. Prior offline QA was on the all-model RC; these new
  modules are included in both cache lists.

The real RC-to-refined upgrade exposed stale offline HTML despite new cache
installation. Both workers now remove earlier versions using fixed family
prefixes and look up offline requests only in their own active cache. This
prevents the older network shell from winning a global cache match. App logic,
Companion IndexedDB, and guest data formats are unchanged.
Worker installation also fetches the full version again, bypassing the
browser's HTTP cache. HTML and Companion module requests do not reuse stale
HTTP-cache bytes before falling back to the active worker's snapshot.
The root and standalone player use a versioned registration URL with
updateViaCache disabled so worker bytes are not mistaken for the older
registration at the same public scope.

**Upgrade hold:** This is a diagnostic candidate, not a verified fix. A
two-build native service-worker test reproduced an old HTML digest offline.
A test of the staged cache changes recovered the root route once but Pix
Party returned the RC page. Explicit version registration also showed the
active worker URL changing during observation. Do not deploy this candidate
until both real asset sets and original local data survive online activation
and another WebKit cold offline restart in the same browser profile.

Paradise Dig for Fossils and Food Factory now use complete local rounds.
Dig uses a 4×3 grid, seven digs, and four-direction clues for three fossils.
Food Factory sorts eight trays by appearance and readable condition labels.
Completed rounds can award Companion materials once; abandoning or losing a
round adds nothing. No timer, guest mutation, native shop item, or link
fixture is implied. The remaining Lab/Garden quick challenges are unchanged.

P’s Tama Friends Memory is a three-round local adaptation (3, 4, and 5
symbols). The player controls when to hide each pattern, named controls work
with touch and keyboard, and only a complete sequence earns 16 local points.

The Smart drawer filters one local card by content category and previews
original clock artwork at a manually chosen time. Changing preview time
does not persist a setting or change Smart RTC. Sweet Bakery and Bakery Day
are original Companion entries, not captured TamaSma Card data.

Paradise Charge UFO is a local energy puzzle with six batteries, exactly
three connections per launch and a checked unique solution each round.
A successful launch can claim seven local materials; no guest changes.

Both Atelier editions have original Station pack previews and an optional
8 KiB Companion JSON catalog importer. Format `tama-all-atelier-pack-v1`
binds the model and validates every item category; native IR files and
iD-only photo/movie entries never enter iD L state. Previewing does not
write; saving creates one local, backup-compatible record.
Plus Color Pet House is a local layout with three themes and a purchased-room decoration. It never modifies Plus Color storage or IR state.
Tama-Go Figure Arcade unlocks a five-card local sorting challenge for the chosen Companion figure. Winning awards five local points, not native figure DLC.
Friends Jewelry Studio has three original pixel templates and five palette colors. Saved designs stay in the Companion drawer; local Bump previews do not send or consume them.
The 4U family Touch Card Library previews and saves five original themed catalogs. 4U+ destination entries and the two manifest namespaces are kept separate. It does not simulate a successful hardware download.
Meets/On App Park offers four local collectible postcards. They live only in Companion storage, separate from the mirrored read-only Station panel, Meets Studio save writes, and Star Trail.
