# Independent additional original iD generated photo record negatives

D1 commit `777e57d` implements a fixed generated original 4 MiB iD S1C33
receiver. This review does **not** modify D1 or the receiver's generated
CPU instructions. The test reads that exact commit, patches only the
temporary host-generated payload fault intake and expected result oracle
to add nonempty ASCII identifier (first byte at 0x34), corrupt TAMAGO
magic, and wrong group at 0x4E. Each extra generated record has a valid
recomputed checksum so it must reach the CPU's route checks rather than
the checksum-error path. The actual native receiver binary is pinned
`11862b6983d69f1a661fa5af54ade51a7eed7b871c7efb7b12faee04b32345a7`.

The pinned upstream [dlc.c source](https://github.com/maragotchi/tamaemu/blob/7a068d0dc8a19cb72b5d3b62e1a20dc7e0bf6ce9/tools/dlc.c#L102-L119)
identifies original iD route group/category/subtype at 0x4E/0x4F/0x51.
Its [header parser](https://github.com/maragotchi/tamaemu/blob/7a068d0dc8a19cb72b5d3b62e1a20dc7e0bf6ce9/tools/dlc.c#L562-L574)
reads a NUL-terminated ASCII ID beginning at 0x34. Thus an empty
identifier means first byte zero; changing trailing padding after the
first NUL or undocumented 0x50 is not an evidenced route rejection
condition, and is not claimed to be one.

Actual cloud Chromium and Linux WebKit each pass six cases:
photo-dress and photo-background independently reject wrong ID, wrong
magic, and wrong group. All six retain 256 actual native UART/SRAM
received bytes, valid native additive checksum, native route result
0xE2, exact fresh baseline/displaced rollback and unchanged flash.
These are generated diagnostic route/status markers, not real IR frames
or retail Photo Studio acceptance. No D1 file or any transfer lock changed.

```sh
python -B social/native-id-photo-extra-negatives-browser.py ../tama-phase1-private
```
