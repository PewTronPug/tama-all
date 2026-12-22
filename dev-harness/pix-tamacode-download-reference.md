# Original Pix binary Tama Code through actual native optical DMA (generated)

**SYNTHETIC TEST ONLY.** No native stock QR reader, item receipt, physical
camera or firmware acceptance is claimed. The regular browser camera,
consent, ROM/save, Companion preview and 22 transfer locks are unchanged.

The original field format is from [Yukai Li's GMWare.TamaCode](https://github.com/GMMan/tama-code-lib/tree/85c22176d17a0247214802200d4525d90d4d4191)
at 85c22176d17a0247214802200d4525d90d4d4191, GPL-3.0-or-later (the
corresponding COPYING text is included). The isolated JavaScript reference
adapts only the original download record: seed3 + masked50, SHA-256-derived
ASCII hex mask, header TMG + type7, signed little-endian 16-bit item ID,
reserved/padding zeros. No claims for other record types or Party. The
existing MIT QR encoder is used in binary Byte mode (not UTF-8); version3 L,
29 modules and an intact bright quiet zone.

An independently downloaded **local-only** [Bandai official Mission poster](https://tamagotchi-official.com/us/news/02_412/)
was previously pinned at SHA256 8332ea5bce4ba4174f6e308c75c06772722dfe360f0985d71cc4653338d13cc1.
ZXing-C++ 2.3.0 decoded the exact approved crop (1033,135,820), 53 bytes,
raw SHA d90f1b97999bda29dd610b5790e737e848fb03d386a383a6d6f085e4a0a0bcfb,
TMG download type7, item ID16412, remaining bytes all zero. This is
format comparison against an actual first-party published optical code,
not proof of signature/authenticity or successful guest use. No poster,
original bitmap or original encoded byte payload was committed or uploaded.

A different fixed synthetic seed produces the 53-byte test payload locally.
The native *original* ordinary model14 pinned WASM guest copies the intact
QR or a diagnostic variant with all three finder patterns erased through
all 18 native 192×8 pixel DMA strips into guest CPU SRAM, 55,296 bytes,
terminal PC94, cycles9,120,017. It detaches camera and exactly restores
fresh native CPU/LCD, baseline and displaced checkpoint. Independent
ZXing reads only the actual CPU-copied SRAM pixels from the browser, not
the source image: intact QR decodes the exact generated 53 binary bytes
and original download ID; erased finder negative fails to decode. Both
desktop Chromium and Linux WebKit pass the distinct positive/negative.
The decode is an independent **host** comparator, never a replacement
of the stock native scanner. No camera consent request and no retail
unlock. The code admits no arbitrary caller images or firmware.

Commands (test-only dependencies, not a runtime download):
```sh
python -m pip install --target /tmp/tama-qr-oracle zxing-cpp==2.3.0
node --test dev-harness/pix-tamacode-download-reference.test.mjs dev-harness/pix-original-generated-cpu-dma.test.mjs
PYTHONPATH=/tmp/tama-qr-oracle python -B dev-harness/pix-tamacode-native-browser.py
```
Optional original first-party comparison uses only an independently
reviewed local poster: set PIX_LOCAL_MISSION_APPROVED=1 and
PIX_LOCAL_MISSION_PNG=/absolute/local/copy.png. It verifies the exact
source digest and never writes the decoded bytes to disk.

### True cold process and independent model isolation

`pix-tamacode-cold-browser.py` persists only the exact fixed generated
original and Party baseline/displaced native states in an isolated
temporary IndexedDB. It closes the actual browser process, launches
a separate persistent process against that profile, regenerates the
deterministic native reference before admitting stored bytes, then
independently restores each actual native core and compares its RAM,
state and LCD. Original 2,397,934/2,702,422-byte checkpoint arrays;
Party 381,044/692,644-byte native arrays using native raw CRC restore
and canonical host-field-only normalization for comparison. Both desktop
engines pass two cold restores and four cross-model/tampered-state
refusals. Node test also mutates caller arrays while verification is
in flight and checks that captured owned inputs alone are used.
No real guest scan or native inventory proof.

```sh
node --test dev-harness/pix-tamacode-cold.test.mjs
python -B dev-harness/pix-tamacode-cold-browser.py
```
