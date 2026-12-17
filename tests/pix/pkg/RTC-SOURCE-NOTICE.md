# Original Pix RTC replay source

The optional original Pix catch-up WebAssembly build is
`pix_fast_direct_a350ca56.wasm` (SHA-256
`a350ca569c2653575315b4589dc84f131968dbda0dd8a42df2ed34d54e29da4e`).
[Download corresponding source](./pix-rtc-a350ca56-corresponding-source.tar.gz).
The archive includes the exact WAT, rebuild scripts, retained PocketPet and
Capybara source, and GPL-3.0-only terms and upstream notices.

This is a software-only implementation. It contains no Tamagotchi firmware or
save data. In regular mode, the standalone original Pix player can use the
optional replay engine for a catch-up of at most ten minutes. The normal
foreground engine, Kids Mode, and Pix Party use their existing engine paths.

## Wider regular Pix replay

`pix_fast_direct_15b90e5d.wasm` (SHA-256 `15b90e5d12676020be1de7b3bc4436cf969c6ebc50e260a05b20d7771bfcbb79`) uses guarded groups of up to eleven rounds within the existing replay-only path. [Download the corresponding source and rebuild instructions](./pix-rtc-15b90e5d-corresponding-source.tar.gz).
