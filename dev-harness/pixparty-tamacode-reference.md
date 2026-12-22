# Separate Pix Party native generated full QR/YUYV capture

**SYNTHETIC TEST ONLY.** This is not original Pix's RGB565 camera path,
not the shipping Party worker or a stock Party scanner. The separate
pinned [Tamacube Sonix core](https://github.com/maragotchi/tamacube/tree/051a652308737c4a21d20c64f2577df758bd77bb)
and generated-only executable are used. The native stock boot/flash
input is refused in this executable; no caller ROM, image, checkpoint
or arbitrary memory range accepted.

The [GMWare.TamaCode Party support](https://github.com/GMMan/tama-code-lib/tree/85c22176d17a0247214802200d4525d90d4d4191)
GPL-3.0-or-later, July 19 2022 update, describes the independent TG2
header version and type8 Party record. Our isolated test builds a fixed
generated identity LAB, synthetic stats and name with the documented LSB
profile/stat fields and MSB encoded characters; no user identity, friend
data, real device code, retail asset or authentic stock invitation is
copied. Generated 53-byte payload SHA256
009dd8691b89227376811e7393ea5daf11911e00a47809729237e0c754fd5653.
Version1/type8 is intentionally rejected by the original download review.
The native executable embeds only the independently reproducible generated
29×29 QR module matrix. No stock Party format acceptance or original-Pix
sender direction follows from this source reference.

Original Tamacube CAP 320×240 linear YUYV delivers 240 lines to
native DMA address 0x30000000. The actual generated ARM Thumb CPU
polls completion, then copies all 38,400 words to a separate guest RAM
region 0x30040000; it disables CAP before any checkpoint is admitted.
Native output at cycle5,120,000 after four native frame ticks is
153,600 bytes, SHA256
6a5c408bf77abd2d62c9a8b48d50b6852cbdf8ef394db68ff70a0d8e3793c9d8.
The actual guest RAM readback is compared against independent local
YUYV construction, and the returned native pixels—not original input—
are passed to ZXing-C++ 2.3.0 using luma. It decodes the exact 53
binary bytes and verifies the synthetic TG2 type8 profile fields.
Removing all three finder patterns yields separate native RAM digest
229677e812a02cde6ea0ebf776f1160f04060e64fcfc684e51b6bb48a315096d;
the independent host decoder refuses it. A seven-line in-flight
cancel cannot checkpoint even after sensor detachment, and rolls back.
Exact canonical native checkpoint, full 8MiB generated flash, LCD and
fresh displaced/baseline recovery are preserved. Native host-owned
pointer spans and raw CRC handling follow the already reviewed Party
snapshot normalization; no runtime input or stock changes.
Actual Chromium and Linux WebKit each pass all three cases.
The optical comparator **is not the stock guest QR decoder**, and
no actual party/playdate or durable reward is verified.

```sh
ZIG=/path/to/zig-0.15.2 bash dev-harness/build-pix-party-tamacube-candidate.sh qr-generated /tmp/party-qr.wasm
sha256sum /tmp/party-qr.wasm # 89527774febf792337162a453863f23192e77bca2f84900d98bfd75959b8a900
node --test dev-harness/pixparty-tamacode-reference.test.mjs dev-harness/pix-party-generated-cpu-capture.test.mjs
PYTHONPATH=/tmp/tama-qr-oracle python -B dev-harness/pixparty-tamacode-native-browser.py
```

The three prior distinct binaries stock, generated, cpu-generated
rebuild byte-for-byte under the prior pins (74c799b1…, 1a069d51…,
6f861a0f…). No change in the released core or gate.

Separate true persistent process cold-reload and foreign-model rejection
are covered by the shared private `pix-tamacode-cold-browser.py` runner.
The Party verifier compares the exact canonical native state against a
fresh deterministic generated transaction, restores the original raw CRC
stream (never normalized bytes), then recaptures native state, full flash,
LCD and CPU-copied YUYV. It does not accept original RGB565 checkpoints.
Actual Chromium and Linux WebKit both pass; no stock firmware or lock is
promoted.
