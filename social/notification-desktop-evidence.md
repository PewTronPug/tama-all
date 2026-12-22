# Desktop notification route: real browser evidence and remaining OS gate

## Actual worker click boundary (software tested)

`notification-actual-worker-click-browser.py` runs the actual registered
notificationclick handler in the genuine service worker, real IndexedDB
friend policy/inbox/opt-in and three real browser clients (two social
pages plus root shelf). It instruments the handler dispatch and wraps
the actual browser Client.focus/openWindow/matchAll methods only to
record calls; their real results and exceptions are retained. An
explicit generated-only synthetic click is passed to the handler. The
headless permission sensor is injected solely to create durable opt-in,
not to claim browser permission or a native alert.

Both Chromium (cloud desktop) and Linux WebKit (cloud desktop) passed:
- The actual worker enumerated all three native browser clients and
  selected the **exact** source social WindowClient, not the other
  social page or root.
- Native browser focus returned `InvalidAccessError` because synthetic
  dispatch carries no OS user activation. The handler then attempted the
  exact scoped local `/social/?invite=<id>` route. Actual openWindow
  returned the same error. No page was falsely marked focused.
- Terminal invite and current durable opt-out each produced only the
  close call; no client match, focus or open was allowed.
- The unrelated social page did not display the invite.

The existing real Chromium permission API suite also passed the denied
gesture and durable inbox route. The headless shell reports denied even
after context/CDP attempts to grant, so granted/OS remain blocked.
Chromium iPhone-profile and Android-profile checks passed no automatic
permission request, honest Home Screen setup and capability fallback.
These are emulated profiles, **not physical devices**.

## Headful actual desktop gate (BLOCKED in cloud sandbox)

A separate `notification-desktop-os-browser.py` is prepared for an
actual Linux desktop, full Chromium/Chrome and Dunst notification daemon.
It uses generated local profile/inbox, real permission state (CDP grant
and deny, not a human permission prompt), genuine service worker
notifications and the notification daemon's actual default action.
It requires that the real source browser tab be focused and the exact
invite displayed, and checks that denial yields no displayed system alert
while local inbox still works. No fake Notification object or worker
message probe is used for this desktop gate.

Cloud attempt verified an actual isolated X.Org server and an actual
freedesktop desktop Dunst notification service with GetServerInformation:
Dunst 1.12.2, protocol1.2. Official full Chrome for Testing 145.0.7632.6
Linux x64 binary was obtained from
https://storage.googleapis.com/chrome-for-testing-public/145.0.7632.6/linux64/chrome-linux64.zip
(archive SHA256
`b5e3195041af345a668d110f5daf5581961fa3608626ea588c97dd0fe81c4e38`).
Dunst Debian package archive SHA256
`88cc8e6e31632bcdec59526df101aeaf294cde5673e2e5fd9506c3b28de7a461`.
The actual full headful Chrome process aborted before browser startup:
`FATAL:chrome/browser/process_singleton_posix.cc:297 Check failed: . socket() failed: Operation not permitted (1)`.
The sandbox denies the required Unix socket operation. The daemon was
stopped; no OS notification banner or click was asserted. The prepared
desktop script has therefore **not passed** its acceptance gate. Do not
alter sandbox permissions or treat synthetic dispatch as OS activation.

On an authorized disposable Linux desktop with Chrome, a working
graphical session/notification daemon and Dunst default-action utility:
```sh
CHROMIUM_DESKTOP=/path/to/full/chrome DUNSTCTL=/path/to/dunstctl \
  python -B social/notification-desktop-os-browser.py
```

The user still needs real physical desktop OS notification action and
actual iPhone installed Home Screen/PWA notification delivery separately;
Android runtime verification remains pending. A Safari-tab profile
cannot establish installed iPhone app storage or actual lock-screen
push permission. No external push sender was configured, no external
friend contacted, no stock game/save or 22-path transfer lock changed.

## Production worker denial handling follow-through

The initial real-browser experiment also exposed a rejected
`waitUntil` task when both actual focus and openWindow were refused.
The social notification click handler now catches browser client
discovery/open permission failures, and completes without changing the
invite state, claiming focus, or choosing an unrelated client. It
rechecks durable authorization before every client selection/fallback.
Only the social invitation route is changed; regular game notifications
retain their existing behavior. Worker cache version is advanced.

The same real-browser test now requires **no handler rejection**,
actual focus/open refusal where user activation is absent, and the
exact invite still in durable `pending` state. Opening its read-only
local inbox URL in a fresh page navigation displays the exact pending
invite, still without accepting a game operation. Terminal and
opt-out continue to prevent all client operations. Both Chromium
(cloud desktop) and Linux WebKit (cloud desktop) passed this follow-up.
A focused unit regression additionally covers client-discovery denial.
This does not establish native OS notification activation or physical
mobile behavior; the desktop acceptance gate above remains blocked.
