# Paradise browser link: experimental source handoff

This directory is not a live game release. It carries the new Paradise
WebSocket transport and an isolated browser/worker overlay. The existing
site and save behavior are not changed.

- `node network.test.mjs` (Node 22+; Python 3.11+ with `websockets`)
  runs the loopback relay with two generated UART endpoints.
- `node browser.test.mjs` additionally requires Playwright and Chromium.
  It uses a generated guest, not a retail game. The available executor
  could not launch Chromium, so this browser test is not certified.
- The overlay expects a compatible BrowserCore module and WASM supplied by
  the integrating checkout. No firmware, save, key, binary, or private
  checkout is included. The isolated worker only accepts a standard
  Paradise image supported by the existing core loader. Files other than
  framed UART data stay local to the browser.
- The relay is loopback-only. Before offering a phone link, put the room
  route behind an authenticated HTTPS/WSS host that routes each invite
  to the same relay and validates the browser origin. Do not expose the
  local fixture server to the internet.

Verified here: 64 ordered rounds / 128 exact generated frames, waiting
without advancing guest time, third-peer rejection, invalid frame rejection,
and disconnect cleanup. The deliberately small guest-time barrier prioritizes
correctness over speed; real latency and stock gameplay still need validation.
A game gift plus playdate on two physical iPhones is the release gate.
