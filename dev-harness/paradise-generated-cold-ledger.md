# Paradise native generated cold-checkpoint laboratory

**SYNTHETIC TEST ONLY.** This is an isolated browser diagnostic, not a
retail Paradise game, companion gift/playdate transfer, or stock acceptance
receipt. None of the retail gates are unlocked.

The exact pinned full native Link Room candidate executes two fixed raw
Cortex-M programs (transmit bytes `0x31` and `0x47` via native UART). Each
lane executes two 1,000-microsecond steps. The terminal native CPU consumes
the opposite byte at 192,002 executed cycles. Native diagnostics prove no
pending bytes, drop/discard change, or premature session change.

The cold fixture replays this exact schedule independently each time it
opens, using only the generated program and the pinned candidate. A stored
checkpoint must match the replayed native bytes exactly for its specific
lane and stage, before it is passed to native restore. There is no raw
arbitrary-ROM/save import. Restored native serialization is compared
byte-for-byte, and read receipts report SHA-256 of the checkpoint and LCD
and the native PC/register/cycle observation. Host UART telemetry resets
on fresh restore and is not claimed to be persistent game state.

The laboratory stores a single atomic two-lane ledger in the dedicated
`tama-generated-paradise-cold-fixture-v1` IndexedDB database. Revisions
1/2/3 are respectively initialized baseline, exchanged, and rollback.
The baseline survives every stage; rollback retains the displaced
exchanged pair. Invalid/corrupt/stale data fails closed. Explicit abort
and ledger close abort unfinished transactions. The close path explicitly
rejects pending callers as well: Linux WebKit did not settle the immediate
abort-before-request callback without this cancellation path. No normal shelf, key,
Kids Mode, camera, RTC scheduler or game save stores are used.

Run on a local isolated test profile:
```sh
PARADISE_FULL_CANDIDATE=/path/to/exact/candidate node --test dev-harness/paradise-full-generated-guest.test.mjs
CHROMIUM_RUN=/path/to/chrome-headless-shell PARADISE_FULL_CANDIDATE=/path/to/exact/candidate timeout 180 python -B dev-harness/paradise-generated-cold-ledger-browser.py
```

The browser runner starts a loopback-only allowlisted HTTP server and
temporary persistent browser profiles, closes/reopens the actual browser
between stages, checks native readback against the fixed replay and
deliberately corrupts only the isolated fixture DB. It checks abort,
same-profile stale revision, wrong lane, corruption, rollback and retained
displaced state. Chromium and Linux WebKit desktop do not establish
physical iPhone Safari/PWA or Android acceptance. Full retail acceptance
still requires authorized edition-specific stock firmware, verified
native transfer menus, real receiver/gift/playdate behavior, cold reload,
rollback, and independent D2 review.
