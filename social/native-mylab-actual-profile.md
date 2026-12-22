# Actual generated My Lab native worker, APPDATA and profile integration

The earlier `mylab-play-browser.py` uses a synthetic frame worker. This
separate independent test closes that specific native evidence gap:
`native-mylab-generated-fixture.py` constructs a **fixed generated-only**
16 MiB Sonix image with a synthetic AES field/key zero and a short
invented Thumb program. It contains no original code, original unlock
key, retail game asset, player save or private data. Its exact SHA-256
is `aa617f1648fdfac943c907654270ea0eb78e64a3e25d15a26638c5144a51a039`.
The test file is explicitly named SYNTHETIC-ONLY and never deployed.
The header deliberately exercises the existing normal My Lab loader
and key-preparation path; it is **not** a claim of authorized stock
firmware identity or retail menu behavior.

The original shipped My Lab `BrowserCore` executes actual Cortex-M
Thumb instructions. They read the native APPDATA page at 0xDFB000,
use real flash-controller DMA to move a generated valid page from
fixed scratch flash to SRAM and then into APPDATA, and paint two
different pixels via actual SPI0/GPIO LCD writes. First cold boot
paints red/green; the actual restored generated APPDATA marker 0x42
selects a blue/red native branch on reopen. The native rotated
160×128 frame has exact SHA-256 values:

- First boot: `0bcb0c83638d6abcfe9f7c2d6b4c75dc07fd0138fc446068f5981fcca8cce1ad`
- Restored boot: `a8c80036a32c3bf1d443b3957e72a572154195460e8132f3eaa79ebc32cbb122`

Both end at actual native PC 0x170; a 16 ms step reports 1,536,000
and 1,536,001 native cycles respectively because the generated branches
perform different instruction counts. The actual native MLAPP001
journal is exactly 4,138 bytes (one valid generated page), SHA-256
`3c42ab1860eec427a971fca26e8eec11fa68bf0a265ca3a747798fd6e10264b1`.
A separate fresh original core restores it at zero execution cycles
and paints the altered native branch; corruption is rejected before
execution and a separate generated guest returns the original frame.

The browser integration then uses the **unmodified real My Lab page,
native worker, key preparation, file upload, native core, APPDATA
storage and profile media/active-time hooks**, not an intercepted or
mock Worker and not a patched key loader. The actual UI normal file
selection triggers the genuine local generated synthetic boot-key
preparation. The generated input flows through the existing worker as
an isolated disposable browser context. Direct native reference
execution with known generated key zero is separate; the ordinary
UI/worker never bypasses its existing key preparation.

In actual cloud Chromium and Linux WebKit, the test:
1. Enables screenshot capture using the existing profile UI.
2. Uploads the generated file through native My Lab file input and
   observes actual native LCD first-boot pixels, durable APPDATA serial
   1 and exact save hash.
3. Confirms exact local decoded 160×128 profile capture matching
   actual native canvas, individual workspace identity and accumulated
   active time; closes via the normal durable native UI, with no
   additional time after close.
4. Opens a new profile page, confirms Top 3 image and first screenshot
   survived; opens another actual My Lab page with the same original
   generated input, verifies restored progress status and different
   native pixels, unchanged APPDATA serial/hash (no duplicate writes),
   and a new accumulated session plus updated decoded profile capture.
5. Applies a disposable same-tab Kids lock adversarial boundary while
   the real native worker is running; active ledger stops writing,
   then durable close and a final cold profile retain the correct
   updated image.

Observed active time Chromium 10,194 + 10,035 ms; Linux WebKit
10,387 + 10,043 ms. These are conservative real profile observations,
not RTC benchmark values. Both browser runs passed; this is still
not real iPhone/Android verification, stock My Lab or real Paradise
playdate, external friend contact, or any stock transfer unlock.

Run:
```sh
python -B social/native-mylab-actual-profile-browser.py
TAMA_TEST_ENGINE=webkit python -B social/native-mylab-actual-profile-browser.py
```
The fixture is generated in memory for the test; no binary, key,
public deployment or production code change is included.

## Four real native UI/worker model showcase (optional full matrix)

`TAMA_MYLAB_TOP3_MATRIX=1` additionally boots generated-only P1,
Tama-Go and Friends via their ordinary root workspace and native
emulation cores in the same disposable browser context as My Lab.
It accepts only decoded profile captures matching each actual paused
emulator canvas byte-for-byte, checks active time stops while paused,
then destroys and reopens the profile page. The rank and image bytes
must match the actual stored data, not a scripted ledger or fixture
frame. A generated local profile opts into the v4 card's Top 3 and
showcase export. Exactly the ranked three models and thumbnails are
included; the local slot labels and generated ROM filenames are not
exported. No friend was contacted.

| Actual browser | My Lab | Friends | Tama-Go | P1 | Cold Top 3 |
|---|---:|---:|---:|---:|---|
| Chromium (cloud desktop) | 20,225 ms | 16,060 ms | 14,149 ms | 12,066 ms | My Lab, Friends, Tama-Go |
| Linux WebKit (cloud desktop) | 20,259 ms | 16,376 ms | 14,167 ms | 11,910 ms | My Lab, Friends, Tama-Go |

Both full matrices passed. P1 is correctly excluded from Top 3 despite
a genuine recorded native session. The observable ranked My Lab
screenshot is the latest restored native branch, not its first frame.
These are generated native CPU/ordinary UI tests, never stock gameplay
evidence or physical iPhone/Android tests.

```sh
TAMA_MYLAB_TOP3_MATRIX=1 python -B social/native-mylab-actual-profile-browser.py
TAMA_MYLAB_TOP3_MATRIX=1 TAMA_TEST_ENGINE=webkit python -B social/native-mylab-actual-profile-browser.py
```
