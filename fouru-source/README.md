# Tamagotchi 4U clock core

This is the corresponding C source for the 4U-only WebAssembly clock core.
The S1C33 implementation is derived from [tamaemu](https://github.com/maragotchi/tamaemu).
See [GPL version 3](third_party/tama/LICENSE-tamaemu) for the license.

Use Zig 0.15.2 and run `bash build.sh /absolute/path/core-with-debug.wasm`. The
browser artifact omits the eight WebAssembly custom sections with names starting
with `.debug_`. All standard sections are preserved byte for byte. The build
does not need firmware or game data. The adapter uses firmware supplied locally
by the player at runtime.
Run `node strip-debug.mjs /absolute/path/core-with-debug.wasm /absolute/path/fouru-clock-local.wasm` to produce the browser artifact.
