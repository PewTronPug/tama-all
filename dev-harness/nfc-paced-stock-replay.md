# 4U and 4U+ isolated reviewed paced capture path
**STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED.** Mode6 separately builds the original 4U and 4U+ CPU and UART, with detached stock PN512 stub unchanged and the isolated paced host response path. Native exports no generated guest MMIO or arbitrary peer control, only reviewed capture replay. Native 64-byte FIFO streams up to 272 captured payload bytes+optional CRC; sender must supply model-specific original measured delay cycles. Guest may use native keys, CPU ticks and measured TX/RX sequence. It may not skip/mutate normal saves or invent content. Every completed response must be fully drained through actual guest FIFO reads; host reset/Idle/flush, sending/receiving write, 65th TX write, or host reply queue overflow during an outstanding frame quarantines it. Finalization requires exact measured turns and bytes consumed, no outstanding data, native UART and PN512 idle. A dropped or canceled frame cannot be counted as a successful trace.

Use Dev Harness > Reviewed native capture, select 4U paced or 4U+ paced. Independently reviewed authorized 8MiB firmware, baseline full native checkpoint (only 4UQ1 or only CCP1 respectively), region/revision and measured capture are supplied locally with matching SHA-256. A digest alone is not provenance. Schema tama-fouru-pn512-paced-stock-diagnostic-v1 or tama-fouruplus-pn512-paced-stock-diagnostic-v1, with model, format, firmwareSha256, baselineSha256 and contiguous steps. Step keys: tick (at, amountUs 1–8000, after), keys (at, mask 0–7), tx (at, turn, bytes 1–64), rx (at, matching turn, bytes 1–272, appendCrc boolean, delayCycles 0–1,000,000). Last key state must be released. Trace is bounded to 8192 steps and 262144 bytes per direction. Original sender/receiver must provide the actual trace, not synthesized item record. Both model families may not share checkpoint or capture identity. An actual successful isolated trace stores only ephemeral displaced native checkpoint plus four real LCD buffers, and validates exact fresh-instance after/rollback restores; actual browser cold restart and native menu change still require independent D2 stock proof. No normal game storage, firmware or external service writes.
 
Mode6 builds 4U SHA 45f202550ad5c265258970598a5c812c11ce95213ee80ebf7b3c9f999f990247, 4U+ SHA 361d4a3d61413db55a4a34a90149f982374002e2a02dfb574fda1338716bf653. Mode7 generated-only probes have separate ABI and pins eae4789bb177cc9f6bd762b9b9cf7a15de0ffcbf8e3a80d5c8957593e6dcb50c and 11f5d99a9ca40b2edc4fd34f7ba25c667a70274797ac966e7b8674c74103fee5. Actual generated host mode7 proves 136 conserved bytes including 134-byte paced CRC reply, complete two turns, and quarantine for FIFO flush, Idle, Reset, TX overflow and UART queue overflow; no guest CPU or stock proves acceptance. Zero-instruction generated checkpoints restore identically in mode6 and untouched shipped core. Both families reject absent native TX and mismatched checkpoint/capture before any output. Generated and captured paths cannot share a stock gate. No unlock.

### Detached native menu control, before any measured receive

`observeNfcNativeMenuWindows` in `nfc-native-menu-windows.mjs` runs
independent original 4U (4UQ1) or 4U+ (CCP1) CPUs using the corresponding
pinned paced pane, **without attaching** the peer. Supply the exact
authorized local 8 MiB original firmware, a separately reviewed
same-family disposable native baseline and its SHA-256, plus distinct
reviewed LCD fingerprints and bounded button/tick sequences for idle,
peer menu, app menu and cancel. Cancel may visually return to idle.
Before any window, the baseline must restore byte-exactly on both guests.
Capture sampling must not disturb full saved state, frame or cycles.
The returned evidence does not certify menu provenance or observe RF
register traffic. No interpreted air frames, guessed PN512 reply or
NFC injection is allowed by this detached control. Run the separate
reviewed capture path only after real sender/receiver evidence exists.

`node --test dev-harness/nfc-native-menu-windows.test.mjs` exercises
eight paired generated native cuts across the two models. Synthetic
S1C33 instructions execute through the real CPU and initialize a valid
calendar via original MMIO (4U+ refuses a checkpoint at an unset
calendar). No stock window, RF transfer or authentic cue was run.
