# Private Paradise-to-Paradise native Playdate lab

Use the exact pinned Link Room UART-enabled runtime documented in
[the separate Gift lab](paradise-gift-lab.md), using two already-booted
authorized **Paradise** disposable guests, not My Lab and not the public
browser wrappers. The app uses no WebSocket, network or emulated NFC for
this lab. Plain paired `tick(1000)` (emulated µs), `wire_clear/take/rx`
are the cable; normal native menus perform the playdate.

Run generated contract tests:
`node --test dev-harness/paradise-playdate-lab.test.mjs`.

Use two independently scoped slots/saves. Test Land, Water, Sky, Neon
Planets, Jade Forest, Tropics and Glacier individually, pinning each side's
real local firmware identity, exact revision and native host/visitor role.
A same-edition pair is the only admitted fixture here. Cross-edition support
is neither inferred nor denied. Suspend both normal loops; use native Link
screens and advance the paired cable in bounded steps during the session.
Do not inject or replay invented commands.

Provide game observations from the actual LCD/native menus: both roles
ready, both back at idle afterward, and the observable event, relationship
or evolution state appropriate to the exact firmware. Do not invent a
reward, score, relationship change or persistent event. Name the evidence
kind and classify it as native-persistent or transient. In the latter case
cold reload should leave matching held state rather than pretending the
visual session itself persists.

For both participants, hold an exact baseline checkpoint, cold-reopen the
post-Playdate native checkpoint in a new guest, retain its displaced backup,
and restore the baseline into another fresh guest. Dispose all instances
on mismatch or cancel, including one allocated during a late cancel.
Record only independent review and non-sensitive evidence locally; no
ROM, key, save, or UART content is published. Runner never unlocks or
represents a generated test/callback as retail evidence.

Remaining blocker: an authorized pair of real disposable stock Paradise
saves/firmware per exact supported edition and independently observed
native screenshots/session results, reload and rollback on both sides.
The pinned software UART ABI is already available; this does not count as
a played retail session or as a Gift/Neon-only path acceptance.
