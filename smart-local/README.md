# Tamagotchi Smart browser preview

Use your own matching 16 MiB Smart image. This player includes no firmware or saves.
The four touch areas are the four corners of the LCD; use Home to finish entering a name.
At 1× the browser paces the current emulator profile at real time. Transition timing
has not been calibrated against a physical Smart. 2× executes guest work faster and
mutes output until you return to 1×. Native changes save in browser storage; offline
elapsed time uses the saved timestamp and can be paused per save in the regular player. Physical timing and later lifecycle stages still need verification.

The Smart engine is based on maragotchi/tamacube (GPLv3), pinned in
[UPSTREAM-REVISION](./UPSTREAM-REVISION). Download the
[corresponding source and build script](./smart-engine-source.tar.gz).
The public WASM omits non-executable debug sections only; code and data are unchanged.

The RTC worker also has a [matching corresponding source archive](./smart-rtc-engine-source.tar.gz).
