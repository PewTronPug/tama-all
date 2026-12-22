# Generated-only upstream standard Plus Color GPIO pulse diagnostic

Pinned upstream maragotchi/tamaemu commit 7a068d0dc8a19cb72b5d3b62e1a20dc7e0bf6ce9 (source archive SHA-256 1fa5d0eb0167ce3a9908a3c89dbcebfb7ca3bb0a66936058e60c613165ce23f1) exposes standard 4 MiB Plus Color GPIO carrier bit3 and active-low demodulated bit5 at 0x300380. It is separate from Hexagontchi and the current Tama All shelf candidate. This probe uses original periph.c and only the original local Link FIFO branch, excludes network/NFC, and admits no firmware, saves or guest CPU execution.

The real native transmit burst closes only when the gap exceeds 150 microseconds: an initial generated 40 microsecond carrier emits exact 4-byte little-endian gap/mark record [255,255,40,0] after 3001 cycles beyond the final edge (at 20 MHz). The original receiver treats 65535 gap as real, not immediate: bit5 lowers at cycle 1,310,700 then returns high at cycle 1,314,500. Other GPIO bits are preserved. Do not translate these four bytes into synthetic UART framing. Two generated native endpoints exchanged both directions, refused malformed frame and unread detach; Node 2/2. Two Zig 0.15.2 builds matched SHA-256 82c2493cecfdbf6cdd9a4152a701a9847713b2c622975539787bdf8974ca542e.

Build: ZIG=/path/to/zig-0.15.2 bash dev-harness/plus-ir-interactive-build.sh /path/to/pinned-source.tar.gz /absolute/path/plus-ir-interactive.wasm
Test: PLUS_IR_INTERACTIVE_WASM=/absolute/path/plus-ir-interactive.wasm node --test dev-harness/plus-ir-interactive.test.mjs

This is generated native peripheral evidence only, not stock, physical IR radio, current shelf firmware compatibility, item transfer or lock clearance.
