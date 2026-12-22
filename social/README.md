# Private social feature worktree: local identity and cached cards (slice 1)

Open Friends & profile from the regular-mode Help menu. This opens a new tab, not a running slot. Direct social access is excluded from Kids Mode by the existing route guard before the social ledger opens.

Current capabilities: local stable UUID, case-insensitive label collision checks for the known list only, ASCII username (3–24) + exactly four digits, text bio (160 Unicode characters), private-by-default exported card, explicit reviewed add/cancel, favorites, per-friend permissions default off, remove/block/unblock, search, JSON backup explicit review/restore. All social storage uses `tama-social-v1`, never the emulator's save DB. Concurrent edits use revision-checked IDB transactions; stale actions fail closed. Cached cards are not authentication, global identity registration or online presence. Names and bios render as text. Blocking suppresses the exact local card identity, not a global service identity.

Test with `node --test social/profile-store.test.mjs` and `CHROMIUM_RUN=/tmp/chromium python3 social/profile-browser.py` (isolated cloud browser, generated profiles, no actual invites/data). No production deployment. This slice does not implement avatar/media, active time, snapshot capture, WebRTC, reachability, invites, notifications or real iPhone acceptance. All stock gates unchanged.

## Media and playtime (slice 2)
Local bounded PNG/JPEG/WebP image preflight (2 MiB, 4096 per axis/12 MP) plus pixel-only re-encoding, 256×256 avatar and bounded showcase, reset and featured revert to latest. Local screenshot capture is explicitly enabled, never shared automatically, excludes current live phone-camera source and Kids Mode. Separate playtime ledger uses active successful visible paint frames, monotonic capped gaps, separate slot/edition label, cumulative watermark writes and Top 3. Root normal, Smart and standalone Pix/Party hooks are integrated; model-specific actual stock behavior not certified, My Lab frame hook remains separate. Chromium generated image and four-model timestamp/canvas tests passed; these are not native firmware timing evidence.

## Invites and notification capability (slice 3)
Use two explicit imported reviewed friends with playdate privacy enabled. Direct WebRTC manual offer/answer (ordered DataChannel, no external STUN/TURN), exact bounded schema, room/session IDs, strict sequence/checksum, explicit accept/decline/counter, cancel/disconnect/timeout. Manual card link uses a URL fragment and does not auto-add. The regular Paradise post-load button opens the social invite picker in a separate tab; stock guest transfers remain locked and invite receipts say no guest mutation. For direct P2P the cloud browser's ICE gathering returns zero local candidates; blocked safely, no direct connection verified.

Optional local test relay: `python -B labs/social-local-relay/server.py` listens only on 127.0.0.1:8770. Open the local app in two browser profiles and exchange a local relay room code. This is a local fallback, **not** direct WebRTC or an Internet service. Real Chromium contexts independently exchanged invite/decline/counter/accept and disconnected safely; no real friend was contacted. Do not expose the loopback server publicly. Any future remote relay or signaling must use an approved authenticated secure setup.

Notification enable requires a user gesture. Pending invite records are local, insert-only and terminal responses cannot be resurrected. Service-worker notification routing uses validated opaque IDs and fixed same-origin social page; no auto-accept. Generic lock-screen text, opt-out and inbox fallback. iOS requires installed Home Screen web app and iOS/iPadOS 16.4+ where supported; closed-app push delivery isn't configured. Actual Chromium denied permission even after test context/CDP grant; in-app fallback and gesture count pass, OS notification and real click-focus unverified. Physical iPhone/Android remain untested.

Browser tests (generated identities only): profile-browser.py, profile-media-browser.py, play-browser.py, postload-browser.py, peer-browser.py (direct fails closed when ICE empty; TAMA_TEST_RELAY=1 exercises real loopback WebSocket), notification-browser.py (reports grant branch separately). No guest ROM or save mutation, no public deployment.

## Optional shared profile projection (slice 4)
Explicit opt-in v2 JSON cards may carry a re-encoded 96px JPEG avatar and up to three coarse model/edition minute summaries. Incoming avatar decode/re-encode occurs before review; backup restores also review sanitized thumbnails. V1 text-only cards and links remain compatible; link excludes media/time. No raw slots, keys, save data, personal screenshots or last-played IDs in shared cards. Friend cards label Top 3 self-reported. Reachability is in-memory for the exact reviewed active link; local last-seen records only actual direct or local relay handshake. Closing/disconnect clears active status, not a global presence service. Chromium v2 card import, cold reload, privacy default and relay presence tests passed with generated identities.


## Optional same-origin HTTPS relay (private operator setup only)
The local loopback mode remains the default and no network connection starts automatically. On an HTTPS deployment, a user can explicitly choose **Site HTTPS relay (if configured)**, review a friend, then create/join a random room. The browser derives the fixed app-relative `social-relay/` path from the app's own HTTPS origin (never a pasted endpoint). It uses WSS and sends the room capability in a bounded first join envelope, not in a URL. The relay is not direct P2P, the shared card/peer Hello is not proof of real-world identity, and invitations cannot mutate game saves.

For an operator's authorized private deployment, the app's authenticated TLS gateway must proxy only the exact app-relative WebSocket route to the backend's `/social-relay/` on loopback. Example backend command:

```sh
python -B labs/social-local-relay/server.py --secure-origin https://your-private-app.example --port 8770
```

The gateway must require appropriate access/authentication and rate limits; do not expose the backend or put this public on GitHub Pages (static hosting has no relay service). It validates the single configured browser Origin, bounds active connections, rooms, message size, join/idle time and per-peer rate, rejects a third peer, and discards ephemeral rooms on teardown; no server-side persistence. A valid room code is a bearer capability and must be shared privately. Actual browser verification used a disposable self-signed local TLS proxy with test-only certificate handling, two distinct Chromium profiles, generated accounts and explicit Neon invite/decline/mismatch acceptance. This is not physical iPhone testing, external relay deployment, closed-PWA push or direct WebRTC proof. No real identities/saves/firmware were transferred.

Run `python -B social/secure-relay-browser.py` and `TAMA_TEST_RELAY=1 python -B social/peer-browser.py` on a trusted local test machine. The original localhost route stays explicit and is refused by secure mode.


## Gift requests and consent (protocol v2)
An explicitly reviewed peer link can now carry either a Paradise playdate invitation or a narrowly scoped gift request for one of four named Lab catalog references. Permission for playdates alone never authorizes gift requests. Both peers independently validate their current gift permission, exact selected edition, request ID, action and item reference; a gift request cannot be countered into another item or action. Real request acceptance is an **invitation/metadata receipt only** (`giftApplied=false`, `guestRun=false`, `guestVerified=false`, `unlocks=false`). The 22 stock gates still govern all actual game changes. Protocol v1 frames are refused by v2; no silent downgrade. Checksums, bounded replay IDs, exact response binding, insertion before actionable inbox state, revocation and cancellation prevent accidental consent. Generated cloud Chromium two-peer local relay tests prove independent gift permission, request acceptance and no guest transfer; physical devices/direct WebRTC/stock remain separately unverified.

## Text-only friend QR
The local Card link button also renders a standard QR with a four-module quiet zone and a downloadable PNG. The link contains only the v1 text card and optionally the explicitly selected bio. It excludes profile pictures, playtime, screenshots, invite/slot state, and all emulator data. Changing sharing choices or identity clears previous output. Opening the link stages the friend card for review, never adds a friend automatically. Chromium verified canvas generation and the exact link import; physical optical scan has not been verified.


## Terminal consent (protocol v3)
Protocol v3 fails closed on older invitation frames. The requester is the decision arbiter for each exact room/request/action/item/edition. An accept/decline/counter is a proposal until the requester returns the matching terminal result. The recipient UI remains pending and cannot act twice. If requester Cancel wins while another peer accepts or counters, both record canceled and the proposed replacement never opens. An unsolicited or changed positive result closes the link without acceptance; an interrupted pending confirmation remains unconfirmed. Result receipts describe requests only and never authorize a game transfer. Generated duplex tests deliver both crossed orders; actual Chromium local and WSS browser tests prove reviewed invite/decline/counter/accept and clean disconnect, separately from stock or physical-device acceptance.

## Bounded capture picker
Opt-in local emulator captures now retain the latest five (6 MiB total) in a gallery alongside the newest capture. Select a previous capture to pin it; the feature survives reload while the newest keeps updating. Gallery and featured revisions are verified in one local media transaction, so a stale selection cannot replace the pinned image. A two-click clear removes only recent auto captures and latest, preserving the featured copy; reset Featured reverts to latest. No media is included in friend links or sent to a peer. Generated Chromium canvas tests verify the gallery, stale pin refusal, opt-out, persistence and clear/revert; stock gameplay and iPhone camera are not claimed.

## Active My Lab observation and live adult permission
The existing My Lab native workspace now contributes to the local active-play ledger only after its original display-ready/paint event and only while the worker is foreground/active and not preparing exit. My Lab has one exposed local workspace, so its record is a workspace aggregate, not a fabricated per-ROM slot. Root and standalone Pix observers recheck current adult-route/local lock at durable writes. Auto captures synchronously copy only the already-painted canvas before any storage wait and recheck consent/ownership before saving. Generated browser worker verifies the real My Lab page event hook and no new write after the same-tab child lock; this does not verify an authorized stock boot or actual APPDATA save.

## Explicit live profile refresh (protocol v4)
A reviewed friend link supports one request at a time, including a profile-request. This needs the separate per-friend profile visibility preference on both ends, not playdate or gift permissions. The recipient independently chooses Share with unchecked bio and Top 3 options; the signed-off text card carries only ID, display label, explicitly selected plain bio and optional coarse Top3. No avatar, screenshot, slot, save or ROM payload is allowed. WSS relay operators could see approved text, so the UI warns before sharing. The requester sees a separate cached-profile review and clicks Update; exact UUID, collision checks, live connection/policy and revision-checked local transaction preserve existing friend permissions. Revocation closes the live link and clears unaccepted previews. The Similar Top Tamas filter compares local Top 3 with already-known friends' explicitly shared model summaries; it does not discover unregistered people or claim global identity. Real local two-Chromium tests cover profile-only links, opt-in projection, no private slot metadata, explicit update, matching model filter, revocation and cold reload. Version 3 invitation frames are rejected, no silent downgrade. All 22 game locks are unaffected.

## WebKit persistent media fix
Real Linux WebKit reproduced an IndexedDB Blob/File storage rejection after a successfully encoded avatar. Store normalized PNG pixels as bounded copied Uint8Array data instead, and hydrate Blobs only for the local display API. Existing Blob rows still read; appending a capture migrates its previous gallery data without dropping it, guarded by exact revisions. Real Linux WebKit passed avatar/media and v2 shared-card import/reload, gallery pin/clear/rollback, generated playtime/capture, and Chromium equivalents. Linux WebKit is not actual iPhone Safari.

## Reviewed pinned identity (optional)
An adult may explicitly create a local nonexportable WebCrypto P-256 signing key. The v3 public fingerprint card contains only the reviewed identity label, opt-in bio and public point/fingerprint. Compare that fingerprint with the friend through a trusted channel and explicitly pin it. No private key is in a card, backup, save or relay payload. Offline v1/v2 cards remain clearly unverified. A pinned connection requires both matching locally reviewed keys, fresh complementary nonce exchange and mutual proof; each subsequent canonical invitation frame is signed against the same fresh transcript, so wrong role, modified bytes and stale-session replay are refused. There is no unsigned fallback when a pinned key is absent, wrong or reset. Signed relay text is not confidential from the relay operator and possession of a pinned key does not prove a real person's identity.

Pin history is local to an owner UUID. An old backup cannot silently replace or downgrade a reviewed key, even after removing/readding the friend. Previously unknown backup pins require individual fingerprint review. Forgetting a pinned key requires explicit confirmation; a fresh browser needs a newly reviewed key. Chromium and Linux WebKit generated two-context local relay tests exercise key generation, mutual proof, signed request acceptance, nonexportable private key, public-only backup, deliberate forget and no downgrade. No physical iPhone, real user, direct ICE, or stock transfer claim.

Browser QA can use `TAMA_TEST_ENGINE=webkit` for actual Linux WebKit when installed, otherwise Chromium. The mobile-profile notification tests use browser device settings and clearly distinguish them from physical iPhone/Android. iOS Home Screen installation and explicit opt-in remain necessary for Web Push; a configured authenticated push sender is not supplied by the static GitHub Pages build. See [WebKit's Web Push documentation](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/).

Top 3 now shows the most recent locally captured screenshot matching each exact model/edition, independently of the five-item chronological gallery. Captures remain explicit opt-in, local only; the separate bounded cache keeps at most 24 model/edition entries and 12 MiB. Clearing captures removes both histories in the same revision-checked transaction and retains only the deliberately pinned featured image. Actual generated canvas tests on cloud Chromium and Linux WebKit show matching Pix capture after its chronological entry was evicted, latest-image replacement, three displayed matching images, cold reload and clear. No camera consent, stock transfer, physical phone, or external sharing is implied.

Backup recovery preserves local block history by owner UUID. A browser with an existing local owner cannot restore a different owner or a no-profile backup, because local media and active playtime currently belong to a single browser owner. Use a separate clean browser profile for a different identity; importing the same owner or a first backup into a fresh browser remains supported. This prevents old pixels or playtime from being reattributed. Existing current permissions can only be retained if also present in the backup; restored contacts cannot gain access by an old backup. Users explicitly unblock and re-enable permission separately.

Notification permission intent is revisioned across same-origin tabs: an explicit disable invalidates any earlier pending permission result; notifications recheck the exact current intent, local opt-in and browser permission before dispatch and close their own stale tag when possible. Two-tab generated permission-result tests on actual Chromium and Linux WebKit prove the storage race stays disabled after reload. Actual cloud Chromium denied fallback also passed; grant remains denied even after browser test permission configuration, so actual system delivery and OS notification clicks remain unverified.

Optional user-reviewed ICE: choose your own approved STUN or TURN endpoint for manual offers/answers. No external ICE server is contacted by default. The one explicit URL is validated; TURN username/password are separate, never in friend cards or signals and kept only in the page until disconnect/close. Changes invalidate an in-flight reviewed link. The signed transcript binds the WebRTC carrier, independently of either peer’s local ICE choice. The UI distinguishes configured WebRTC from HTTPS and local WebSocket relays, without claiming a TURN path is direct. In actual Chromium and Linux WebKit, two independent generated profiles with a disposable loopback STUN server established a signed/pinned DataChannel, exchanged and accepted a Paradise invitation, and the selected local/remote pair types were srflx/srflx (not TURN). This is a genuine local WebRTC transfer of invite metadata, not public Internet NAT traversal, physical-phone testing, stock transfer or production service.

The reviewed ICE UI clears both TURN fields when the endpoint changes, ICE is unchecked, the friend review is withdrawn, a link ends, or an approved attempt starts. It refuses to construct a native connection to an edited TURN endpoint without newly entered credentials. Actual browser regression uses reserved invalid strings only to prove zero native constructor activity, then reconnects to the disposable local STUN for signed invitation acceptance. The Paradise friend picker can filter by exact declared edition in voluntarily shared play history; unknown-history cards stay available by default, active links are shown honestly, and filtering out a selected offline card revokes its review. It is not a global discovery service or a verified firmware compatibility check.

Cross-engine QA: TAMA_TEST_CROSS=1 TAMA_TEST_PINNED=1 uses different live Chromium and Linux WebKit browser processes instead of two contexts from one engine. The signed direct DataChannel invitation and acceptance succeeded with local srflx/srflx candidates. It is desktop-engine interoperability only, not a physical iPhone/Android run.

The live connection label now classifies the last observed selected ICE candidate pair as direct or TURN using only candidate types, never addresses. Unknown/ambiguous reports remain unclassified. Actual Chromium ↔ Linux WebKit signed test verified srflx/srflx and matching UI. Mobile-profile QA caught an iPhone SE viewport expanding from 320px to 452px and short touch controls. Fixed long identity/fingerprint wrapping and 44px input/label/summary targets; actual Chromium and Linux WebKit iPhone SE (320px), iPhone 13 (390px) and Pixel 7 (412px) profiles fit their exact viewports and touch filter works. Not physical mobile hardware.

Review withdrawal, peer terminal close, and cross-tab friend-policy revocation
now clear stale manual SDP fields and relay invitation/join text in the
connection panel. An actual signed Chromium ↔ Linux WebKit loopback invite
proved that previously the closed connection retained the copyable SDP. The
regression explicitly withdraws review, checks both panes have empty
signaling fields, and refuses a new connection until review. Local relay
regression blocks the friend in a separate same-origin tab and checks both
peers discard old room/join text. These are generated identities, not
Internet reachability, stock guest transfer or real mobile OS notification
proof.

Cross-tab friend-list and picker now refresh when local policy changes, rather
than continuing to show a removed/blocked friend’s cached card. A held editing
draft is not overwritten; conflicting authoritative profile edits retain the
original form revision, invalidate old share artifacts, and refuse stale
submit. Friend-row actions capture the exact rendered revision, so an old
detached control cannot target a later row after refresh. Actual Chromium and
Linux WebKit reproduced the old stale card and passed the new block, picker,
draft, conflict and cold reload workflow. Existing profile CRUD, blocked
tombstones, backup, stale controls, direct Kids route, and real local relay
revocation regressions passed. These are generated identities only.

Terminal inbox transitions now revoke the matching generated/real system-alert
handle (direct fallback or service-worker tag), after a successful exact
room/friend receipt update. The direct alert click re-reads the inbox before
any focus action; a revoked or expired invite cannot reopen as live. Explicit
opt-out closes only this app’s invite tags and cross-tab fallback handles,
leaving normal care alerts untouched. Captured expected identity is immutable
across the asynchronous transaction. Cloud Chromium and Linux WebKit use real
inbox/StorageEvent and generated permission/notification sensors; they reproduce
the old stale alert and pass terminal, opt-out, same-ID mismatch and delayed
expiry cases. This is not actual OS alert delivery, native iOS PWA or external
push verification.

Root service-worker social notification clicks now re-read the exact durable
local inbox before finding/focusing any client, and again after client
discovery. Missing, terminal, expired or unavailable records fail closed
instead of opening an unrelated or stale invitation. A missing inbox is
not created by the notification click. The old worker route reproduced
a stale terminal focus in the isolated VM; seven worker/route checks
passed after the fix. Actual controlling Chromium and Linux WebKit
workers, real IndexedDB, test-only message sensor and scoped source-client
checks confirm the guard and fixed application scope. No actual OS click,
permission grant, lock-screen delivery or physical iPhone is asserted.

The durable invitation inbox preserves the original peer callback's
wall and monotonic deadline through delayed policy/IndexedDB admission;
it never grants a new 60-second window. It refuses expired before and at
the transaction, and a durable observation of expiry or a backwards
clock invalidates the exact pending ID permanently. A subsequent clock
rewind cannot make it live again. Both the application and service worker
use this gate; applying an incoming decision checks the matching durable
pending row and original live peer deadline. Native stock transfers
remain separately locked. Actual local two-engine IDB and real signed
cross-engine delayed receiver tests cover this. Reachability route
classification now retries bounded real ICE statistics after readiness,
so initially empty candidate reports do not permanently hide an
observed direct route. It never guesses a direct route when stats remain
unknown. Tests delay only the statistics report, not the datachannel.

### Reviewed cached profile deadline
The incoming text-only peer profile review now captures a single 60-second wall/monotonic deadline as soon as the receipt arrives, before IndexedDB reads. A rewind or expiry terminalizes that review; user confirmation and queued writes recheck it, including the IDB put completion event. This is local peer-profile state only. `profile-review-deadline-browser.py` reproduces the former stale cached-profile overwrite and exercises an actual two-context relay; no native game or physical phone proof.

### Media commit-time ownership
The media write transaction now checks ownership on the actual IndexedDB put success event as well as before the request; canceling/losing consent before commit aborts the entire transaction, including the capture gallery, latest screenshot and showcase rows. The profile-media-commit-race-browser.py test reproduced the previous overwrite in a real isolated Chromium database with generated pixels, then verifies atomic preservation and a cold reload. No real user media touched.

### Presence observation commit and clock ownership
Cached last-seen time is captured before asynchronous storage, and queued IndexedDB put success rechecks link ownership while the transaction can still abort. Older/rewound wall-time events cannot replace a newer observation. The actual Chromium reproduction persisted a disconnected observation before this change; generated browser tests now preserve only the authorized prior row after cold reload in Chromium and Linux WebKit. The UI continues to distinguish cached last-seen from live reviewed P2P reachability.

### Explicit offline Top 3 screenshot card (v4)
The profile's optional **Include latest gameplay thumbnails for shared Top 3** checkbox requires the separate Top 3 opt-in. It produces up to three model/edition-matched 128px JPEG thumbnails (each <=6 KiB, whole JSON <=50,000 bytes) from locally recorded active gameplay canvases only. Import separately reviews the unverified offline identity, decodes/re-encodes every image and caches the approved card, including its coarse playtime and capture date. No slot labels/IDs, raw screenshots, saves, keys, external URLs, automatic sharing, global identity or upload service are involved. V1 text share links/QR, V2 avatar/Top3, v3 key cards and signed live text-only profile updates remain separate. Backup preserves reviewed thumbnail cards; block removes media and old backups cannot grant new permissions. A text update can preserve only matching Top 3 media, otherwise removes it. Remote copies cannot be revoked. Clearing local captures and changing share choices clears the current card; final durable profile/media revision read-back refuses in-flight cross-tab bio/image edits before creating fresh output. Tests use generated canvases and disposable browser contexts, not stock gameplay or physical iPhone.

### Paradise post-load picker readiness
The root previously checked launchPending during initial core adoption and did not refresh after launch cleared it. The button now uses one authoritative readiness predicate for visual state and click, re-evaluated on launch finally, workspace changes, RTC/departure flags and adult-mode storage changes. It requires a running selected Paradise core, completed loading, and no protected/recovery or navigation state. Opening is still a user gesture. The root supplies a one-use random fragment capability to a new noopener same-origin tab; the picker immediately strips the capability, sends a fresh random challenge through an ephemeral BroadcastChannel, and the root answers only while that exact core and ROM selection are still ready. Eight-second deadline, pagehide, departure, selection and Kids revocation bound the handshake. Direct or forged links, unsupported channel and stale proof remain invitation-only with no claim of loaded game context. The historical readiness message does not prove edition, native menu/transfer, or current peer availability; no guest metadata, saves, keys, or lock changes. Separate browser contexts still must explicitly select a declared planet. Generated root lifecycle and channel tests in Chromium/Linux WebKit do not establish retail boot or phone proof.

### Offline friend profile refresh
A newly received offline card for the same exact unpinned friend UUID and username/tag can be explicitly reviewed to replace cached text, Avatar, Top 3 and screenshots. An unchanged verified local revision is required; the update never grants permission, changes the friend identity, or silently trusts a new pinned key. Cancellation leaves cached data unchanged. A text-only refresh removes prior optional media; pinned or previously pinned identities cannot be downgraded through offline JSON, and blocked cards cannot refresh. Browser tests verify two separate users, cold reload, old permission retention, mismatched label refusal, and pinned downgrade refusal. Offline data remains self-reported, not globally authenticated.

### Crossed signed invitations
Simultaneous peer invitations no longer disconnect both friends. The
requester UUID ordering selects one surviving *unaccepted* request, the
other requester explicitly cancels, and exact terminal identity prevents
an older receipt from hiding or changing the surviving request. Neither
action or planet is automatically accepted. Actual two-browser pinned
same-origin local WSS tests in Chromium and Linux WebKit and actual
Chromium↔Linux WebKit signed RTCDataChannel through reviewed loopback STUN
verify the canceled receipt leaves the winner's pane visible, Cancel
enabled, Send disabled, and explicit receiver approval necessary. The
generated test delays only delivery of the signed frames; both actual
transports remain live. No public networking, stock transfer, physical
phone or closed-app Web Push is claimed.

### Disconnected-session permission work no longer blocks reconnect
The ordered send/receive promise chains belong to the current connection.
On close, both are detached immediately. Any old asynchronous permission,
packing, or signature continuation checks its pinned channel, authorization
object, room, and epoch before touching the new session. Inbound and outbound
regressions hold a policy promise, disconnect and reconnect, establish a new
signed session, and explicitly accept a new request **before releasing** the
old promise. The old frame never reaches the replacement or changes its
state. The generated test originally failed on both held directions. Actual
signed local TLS relay in Chromium and Linux WebKit passes both directions;
this is metadata transport, not a stock transfer, OS notification, or
public Internet claim.

### Native root profile verification and durable notification clicks
Actual cloud Chromium and Linux WebKit exercised the **normal root shelf UI** for four generated, non-retail firmware images: P1, P2, Tama-Go and Friends. The shipped guest WASM really ran, normal device slot IDs owned foreground observations, actual wall samples were about 12/14/16/18 seconds, a paused interval accrued no additional recorded time, and three matching native-canvas captures survived a cold profile page. On reopening the saved generated P1 from the shelf, native RTC replay of 57,415 ms (Chromium) / 73,158 ms (Linux WebKit) was excluded from social time; only new ~2.6/~2.3 seconds foreground counted. These are generated native execution, not full stock gameplay or physical iOS acceptance.

Notification click payloads now use version 2, with exact durable opt-in intent and inbox admission bound to the reviewed owner UUID, friend pin, local signing-key fingerprint where pinned, and exact social-policy revision. The controlling Service Worker checks the live local inbox, opt-in row, friend permission/policy revision, and local key row before routing; stale/legacy alerts, blocked/removed/revoked friends, missing keys, and prior consent cannot focus a cached invitation as current. Any intervening policy edit conservatively invalidates the old notification; a new invite can be sent. Opt-out closes native fallback alerts immediately, and acknowledges durable revocation only after IDB commit. Real controlling workers in both cloud browsers passed generated permission and current/revoked/blocked/key-persistence tests; signed loopback peer UI confirms actual admitted identity binding. No OS permission grant or physical click proof is claimed. The WebKit Home Screen opt-in and external authenticated push-sender constraints still apply ([WebKit official Web Push](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)).

### Private signed reconnect wake / Web Push preparation
The private setup page `social/push-setup.html` does not silently subscribe, contact a sender, change an existing care-alert subscription, or share any subscription details in a friend card. On an installed, permission-granted browser, review a trusted sender's canonical public VAPID key then explicitly click Subscribe. An existing different subscription is refused; withdrawal invalidates export but does not blindly unsubscribe a potentially shared registration. Separately review the locally stored subscription and download its private setup file only for a trusted sender. A reviewed locally pinned friend and current room UUID permit creation of a signed 60-second reconnect wake file; it is **not** a live invitation or a transfer. Export rechecks current profile policy and exact local identity across async operations.

The root Service Worker has a signed-wake branch, binding the payload to the exact local owner, current pinned friend's P-256 key, allowed playdate policy/revision, current local identity key and durable notification opt-in. Tampered, expired, duplicate, revoked or wrong-recipient wakes cannot create an accepted live invite. A valid wake stages a cached-only inbox row with a separate ID and an ordinary system notification, whose click only opens the cached reconnect instructions; a separate live peer connection and explicit new approval are required. No guest save or card changes. The actual controlling worker, WebCrypto and IndexedDB were tested in cloud Chromium/Linux WebKit using a test-only push-handler invocation and notification display sensor. Not an external PushEvent or OS delivery claim.

A private sender operator CLI lives in `labs/social-push`, using the official [pywebpush](https://github.com/web-push-libs/pywebpush) library 2.5.0. It verifies the signed envelope, reviewed public sender card, exact recipient, expiry and approved vendor HTTPS origin before any gateway traffic; local encryption-only is default. It never logs the endpoint, auth secret, private key or body, and refuses redirects. Generate a VAPID P-256 PEM privately outside the repo (e.g. `openssl ecparam -name prime256v1 -genkey -noout -out /private/vapid.pem`); supply its uncompressed public point as base64url to the setup page. Run the CLI only with authorized files:
```
python -m pip install -r labs/social-push/requirements.txt
python labs/social-push/send_wake.py --subscription /private/subscription.json --wake /private/wake.json --sender-card /private/reviewed-public-card.json --expected-origin https://updates.push.services.mozilla.com
```
The dry run validates and encrypts locally. Deliberately add `--send --vapid-key /private/vapid.pem --contact mailto:your-approved-contact` only when sending a real signed request to the reviewed recipient. An accepted HTTP gateway response is not proof the device displayed it. For real cross-network/closed-app behavior an authenticated hosted sender/registry, exact physical PWA subscription permission, external delivery and click test are still required; no service is deployed here.

## Reviewed cached wake reconnect

A verified signed worker wake may offer an exact pinned friend, declared Paradise edition and private room. It remains a cached request, not a live invitation. No socket opens until the user explicitly chooses the local or configured same-origin HTTPS relay and clicks **Connect to this reviewed friend**. Each asynchronous pre-connect stage revalidates the current inbox row, immutable expiry/room/edition, local owner key, friend's pinned identity and original policy revision. Cancel, expiry, policy changes or changed controls invalidate the selection. Only a fresh authenticated live request can be accepted; no guest receives a frame or save change from a cached wake. `node --test social/wake-reconnect.test.mjs` covers rejected stale, wrong room, revoked policy, held key rotation and final socket permission. `social/wake-reconnect-browser.py` drives two generated identities through genuine loopback WebSocket signaling and a controlling service worker using a test-only wake/display sensor; no external Web Push, OS notification click or retail acceptance is claimed.

Actual ordinary Paradise shelf test: `social/native-paradise-picker-browser.py` imports a generated raw Cortex-M test image with a Thumb self-branch, boots the shipped native Capybara core through the normal root Workspace, opens the friends picker only after the actual core load, verifies declared edition remains unknown, and observes native active wall sampling, pause exclusion, exact 128×128 capture and cold profile. No stock game/connection or firmware edition acceptance.

Actual ordinary Meets shelf test: `social/native-meets-play-browser.py` boots the shipped T18 emulator with a generated ARM instruction loop through the normal root, records foreground wall time and exact 128×128 capture, checks pause exclusion and cold profile, then uses the actual Meets Studio +25 points form. The unsupported generated firmware is rejected with exact paused checkpoint bytes, revision and metadata unchanged once the normal 15-second autosave has settled. The first harness sample intersected ordinary periodic autosave (revision changed, same digest); no stock writer acceptance.

### Generated native profile coverage across all 15 device routes

`social/native-color-root-play-browser.py` boots actual shipped standard iD, iD L, P's, 4U, 4U+ and Plus Color native runtimes in the normal shelf. Independent generated S1C33 loops use each core's native reset geometry; visible foreground time, pause exclusion, exact slot identity and decoded 128×128 pixels versus the paused native canvas, plus actual displayed cold Top3 order. Generated images have no stock RTC setup or content. `social/native-smart-pix-play-browser.py` covers actual shipped Smart and original Pix/Pix Party worker routes with separate generated test images, pause/cold exact pixels, zero phone-camera request and Party camera still disabled after pause/resume; the original Pix is the separate anchor tile route. No physical or stock evidence, camera input, QR or game transfer.

Meets profile edition tagging uses only the pre-existing exact full firmware fingerprint table (Fairy v057/Magic v058), cached by hash in the normal native frame route. Unsupported/renamed/malformed input remains unspecified; this descriptive feature never opens a transfer/write gate and doesn't infer any other model/edition. Existing historical playtime remains unchanged. `node --test social/profile-edition.test.mjs` exercises the actual extracted small root helper and frame call binding.

Linux WebKit 26.5 cloud desktop: restored runner and local dependencies; repeated the six generated Color routes with decoded-pixel comparison, Smart and independent Pix/Party routes (Party measured from launch click, not delayed visibility observation), real native generated Paradise/Meets with decoded-pixel comparison, actual signed cached wake via local relay. No real mobile browser or physical notification behavior implied. Existing classic/T7 actual root tests are additionally being checked for the same decoded-pixel invariant. Test timing measures foreground observation conservatively and is not a native RTC speed benchmark.

### Generated native Paradise social-composition QA (private harness only)

With the reviewed D1 source checkout and full compiled candidate available, run
`TAMA_TEST_CROSS=1 TAMA_TEST_HANDOFF=1 TAMA_TEST_ROLLBACK=1 python -B social/native-paradise-full-link-browser.py <d1-dev-harness-dir> <candidate-dir>`.
The harness hosts a bounded loopback-only test origin and creates two disposable
browser profiles through the existing Friends UI. It exercises actual friend-card
pin review, real signed WebRTC invitation decline, incompatible declared planet
refusal, matching invite acceptance, and the receiver's durable request receipt.
It then intentionally composes a **separate test-only** signed native diagnostic
channel using the same browser-held identity keys and accepted request UUID.
Two already-open generated CPU guests remain checkpoint-identical during
invite review; separate Ready controls authorize deterministic native pulses.
The Undo control restores the original serialized generated guest and compares
its LCD; it also reconstructs the displaced checkpoint for independent comparison.

Use `TAMA_TEST_CANCEL=before-ready` or `TAMA_TEST_CANCEL=mid-slice` to exercise explicit
cancel, or `TAMA_TEST_TAMPER=1` with rollback to exercise signature tamper rejection.
This is not a production handoff, live-friend authorization protocol, stock game,
cold-browser save persistence, physical iOS test, or retail lock clearance.

### Read-only launcher invitation advisory

The post-load Paradise picker may now report one accepted *declared planet*
playdate back to the same open workspace. The picker must be opened from the
running root, complete its ephemeral same-origin challenge, and complete a live
pinned friend invitation with its current playdate policy. The root only displays
a historical advisory; it receives no friend identity, game slot/hash or guest
data. The channel closes on delivery, timeout or revoked context. The historical
note expires after two minutes, clears on pause, root replacement or navigation,
and is never a native-link credential. Stock transfers remain locked.

`TAMA_TEST_CROSS=1 python -B social/native-paradise-receipt-browser.py` exercises
actual generated ordinary root guests and the genuine signed Friends picker over
loopback WebRTC. Use `TAMA_TEST_REVOKE_ROOT=1` to pause one root before acceptance,
or `TAMA_TEST_BLOCK_FRIEND=1` to block a pending friend request. These are desktop
Chromium/Linux WebKit tests, not stock guest transfers or physical iOS proof.

### Full generated 36-byte Paradise packet diagnostic

Run `TAMA_TEST_CROSS=1 python -B social/native-paradise-packet-browser.py
<d1-dev-harness-dir> <candidate-dir>` using the reviewed compiled candidate
and D1 generated packet/checkpoint factory. A distinct signed wire version binds
both peers to the synthetic Paradise 50-us fixture before native attachment.
The 19 peer-ready rounds must yield equal native CPU cycles (91,213) and exact
opposite 36-byte SRAM readback. Valid terminal checkpoints are captured before
detachment resets the wire diagnostics; Undo rebuilds the exact baseline and
the displaced native terminal state independently. `TAMA_PACKET_FAULT` accepts
`cancel`, `truncate` (signed malformed length), `reorder` (signed wrong sequence),
`tamper` (invalid signature), `byte-reorder` (valid signature over wrong payload,
detected by guest SRAM/fixture admission), and `quantum-mismatch`.
All are generated diagnostics, not stock firmware or production multiplayer.

### Full generated Color 24-byte IR packet diagnostic

`TAMA_TEST_CROSS=1 TAMA_COLOR_MODEL=ps python -B social/native-color-packet-browser.py <d1-dev-harness-dir>`
runs actual Chromium ↔ Linux WebKit with the pinned D1 generated S1C33 P's
factory. Run again with `TAMA_COLOR_MODEL=idl` for the separate iD L profile.
Both explicit Ready votes precede a signed version 3 native IR attachment,
54×20-us matched barriers and expected 19,906 CPU cycles per side. Verify
24 ordered one-byte exchanges and exact opposite SRAM, detached native CCP1
and fresh terminal checkpoint/LCD reconstruction. Undo recreates the initial
zero-cycle generated program and compares PC/LCD; this is **not** restoration
of a serialized initial CCP1 because guest calendar setup has not run.
`TAMA_COLOR_FAULT=cancel` interrupts both guests and checks native quarantine,
`corrupt` refuses a signed wrong-payload terminal by the exact SRAM gate,
`model-mismatch` and `quantum-mismatch` reject before attaching/ticking.
No retail ROM, real user save, production IR transfer, physical phone, or lock
clearance is exercised here.

For the initialized Color variant set `TAMA_COLOR_INITIALIZED=1`. Signed
version 4 adds separate explicit Start votes after both Ready votes; the
native CPU begins from a valid serialized 368-cycle CCP1 and cannot progress
while waiting for either vote. The generated native button path completes
55×20-us matched rounds at 20,643 cycles. Undo independently reconstructs the
exact baseline CCP1/LCD and retained displaced terminal CCP1/LCD. Interrupted
native packets must refuse checkpoint admission and restore the exact serialized
baseline. Wrong version or model remains refused before native attachment.
This is a bounded synthetic diagnostic in desktop browsers, not retail transfer,
production multiplayer, or physical iPhone verification.

### Original 4MiB iD generated signed packet diagnostic

`TAMA_TEST_CROSS=1 python -B social/native-id-packet-browser.py <d1-dev-harness-dir>`
uses D1's independently pinned original 4MiB S1C33 iD generated peer API.
Signed version 5 binds model and 512-cycle timing profile before attachment.
Both peers vote Ready then Start; no CPU advance while waiting for votes.
98×512 native CPU-cycle barriers advance from a 1,024-cycle initialized
checkpoint to 51,200 cycles; 24 one-byte UART chunks per direction are
validated against actual opposite SRAM, terminal native PC and UART counts.
Undo independently rebuilds baseline and displaced native checkpoint bytes,
full NOR and LCD. `TAMA_ID_FAULT=cancel` checks native discard/quarantine and
exact baseline rollback; `corrupt` checks the ordered terminal SRAM/NOR gate;
`model-mismatch` and `quantum-mismatch` reject authenticated incompatible
headers before attach or tick. No stock ROM, retail game, real-user save,
or physical iPhone acceptance is represented by this synthetic harness.

### Plus Color signed host waveform -> generated GPIO receiver only

`TAMA_TEST_CROSS=1 python -B social/native-plus-gpio-trace-browser.py <d1-dev-harness-dir>`
runs actual signed WebRTC from a disposable **host synthetic waveform sender
(no guest/transmitter)** to a separately pinned generated Plus Color 4MiB
native GPIO receiver. Signed version 6 binds the fixed two-group width-code
profile before either group is scheduled (1000/3000 guest-cycle lows, 1200
high gap). Both Ready votes are explicit; each host group is also sent by
an explicit button. Native CPU samples 64 edges and decodes A5 3C 81 6E
into actual native RAM, 400→50,800→99,200 cycles. Valid terminal and baseline
native CCP1/LCD are independently rebuilt. Test `TAMA_PLUS_FAULT` with
`cancel`, `partial-cancel`, `expire`, `corrupt`, `model-mismatch`,
`profile-mismatch`, `partial`, `order`, and `tamper`. Observation receipts
are not acceptance: corrupted native bytes refuse the exact checkpoint gate,
partial transfers are quarantined, and incomplete/expired sessions restore
the baseline. This is not stock IR, native TX, a bidirectional guest connection,
production multiplayer, or physical phone verification.

### Signed 4U/4U+ native CPU PN512 TX -> synthetic host -> native RX

`TAMA_TEST_CROSS=1 TAMA_NFC_MODEL=fouru python -B social/native-pn512-host-response-browser.py <d1-dev-harness-dir>`
uses the fixed generated native 4U CPU and its own 4UQ1 format. Run with
`TAMA_NFC_MODEL=fouruplus` independently for CCP1. Signed v7 binds the exact
model, format and generated trace profile before native attach. Genuine native
CPU TX produces each of two four-byte requests; only then may the separate
host explicitly return its fixed twelve-byte response. The guest CPU remains
frozen while signed response is pending, and the native PN512 model appends CRC.
Actual CPU reads 28 response bytes including CRC and both IRQ96 witnesses.
Both independent native families finish 73×20-us slices, 600→44,401 cycles;
baseline and retained terminal checkpoint/LCD restore exactly. Use
`TAMA_NFC_FAULT=cancel|expire|corrupt|model-mismatch|format-mismatch|profile-mismatch|request|partial|order|tamper`
for generated negative scenarios. A tampered or malformed signed response
never reaches the native receive path; a designated valid signed corrupt
response exercises the actual native SRAM gate and cannot produce an accepted
checkpoint. No stock NFC/DLC, physical RF, second native NFC peer, production
multiplayer, or physical phone verification.

### Explicit pause while reviewing Paradise invitations

The normal loaded Paradise workspace also offers **Pause & review
playdate**. This uses the normal game Pause action and its ordinary
checkpoint request before opening the existing Friends picker.
The real native root scheduler and active-time observer stop; game
button and rotary input are ignored while this specific review pause
owns the same native session. This is voluntary guest suspension,
not recognition of the stock native connection menu. The original
running-picker action remains available.

The ephemeral same-origin readiness advisory distinguishes a manually
paused workspace from a running one. It conveys no ROM, hash, slot,
key, save or guest permission. A signed social invitation still needs
separate friend consent, model/planet review and acceptance. Decline,
cancel, mismatched planet, block and acceptance do not resume or
modify either guest. Acceptance may show a one-shot, historical
advisory only. Resume destroys the review ownership; late picker
advisories cannot follow the player into the resumed or a replaced
workspace. Neither peer receives permission to run or transmit native
game packets. Resume is explicit and local.

Independent generated-only browser test uses two real normal root
Paradise native CPU guests (ordinary raw loader), separate generated
profiles, real pinned identity and signed WebRTC friend invitations,
and actual root IndexedDB checkpoints. The serialized native state
bytes are hashed before and after the shared paused review; exact
same bytes are required, including attempted A and rotary input.
Authorized stock menu detection, real synchronized guest transfer,
and retail playdate acceptance remain locked and are not implied.

Run with configured local cloud Chromium and Linux WebKit:
```sh
TAMA_TEST_CROSS=1 TAMA_TEST_PAUSE_REVIEW=1 python -B social/native-paradise-receipt-browser.py
TAMA_TEST_CROSS=1 TAMA_TEST_PAUSE_REVIEW=1 TAMA_TEST_REVOKE_ROOT=1 python -B social/native-paradise-receipt-browser.py
TAMA_TEST_CROSS=1 TAMA_TEST_PAUSE_REVIEW=1 TAMA_TEST_BLOCK_FRIEND=1 python -B social/native-paradise-receipt-browser.py
TAMA_TEST_CROSS=1 python -B social/native-paradise-receipt-browser.py
node --test social/*.test.mjs
```
