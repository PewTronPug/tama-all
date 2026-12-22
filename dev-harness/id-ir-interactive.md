# Generated standard iD upstream IR diagnostic

This is separate upstream 4 MiB standard iD DeviceProfile source from pinned maragotchi/tamaemu 7a068d0, **not the current Tama All 8 MiB iD build**, not iD L/P’s, and not stock/guest CPU gameplay. The verified original local Link FIFO and MMIO UART provide native generated single-endpoint TX/RX. Network and NFC stubs refuse use; WASI imports on the software probe are inert/refused. Original first native TX is ready at 1600 cycles, no take at 1599; RX uses its native absolute pacing. Generated same-model exchange, bounded 32 bytes, quiet detach, unread abort, pin/variant/firmware rejection tested. Source-only archive SHA 1fa5d0eb0167ce3a9908a3c89dbcebfb7ca3bb0a66936058e60c613165ce23f1, exact output SHA 5f489b6a4b718bbe1a66b21b77b535fb44464da5115eedce654b87e1cd16f65f. Reconstructed after cloud reset from preserved source recipe, output reproduced exact previous digest and Node 2/2. 
```
ZIG=/path/to/zig-0.15.2 bash dev-harness/id-ir-interactive-build.sh /path/to/pinned-source.tar.gz /absolute/path/id-ir-interactive.wasm
ID_IR_INTERACTIVE_WASM=/absolute/path/id-ir-interactive.wasm node --test dev-harness/id-ir-interactive.test.mjs
```
No stock, native item/media acceptance, physical device, or lock clearance.
