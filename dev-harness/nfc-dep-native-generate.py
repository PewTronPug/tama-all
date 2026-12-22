"""Derive an isolated upstream protocol target without captured proprietary app bytes.
The archive is checked by the build script. No input files are accepted by the WASM.
"""
import sys
from pathlib import Path
src = Path(sys.argv[1]).read_text()
assert src.count('#include "nfc_taps.h"') == 1
src = src.replace('#include "nfc_taps.h"', '')
start = src.index('static void np_build_tap(Emu *e)')
end = src.index('static void np_send_fragment', start)
# Keep upstream framing/fragmentation while replacing proprietary app content
# and MIME type with explicit software-only bytes, deliberately not a Tama pack.
part = src[start:end]
part = part[part.index('    /* One long-form NDEF MIME record'):].replace('application/jp.co.bandai.tamagotchiapp','application/x-tama-synthetic-diagnostic')
new = '''static void np_build_tap(Emu *e)
{
    NfcPeer *p = e->nfc_vpeer;
    uint8_t app[300];
    int total = sizeof app;
    for (int i=0;i<total;i++) app[i] = (uint8_t)(i ^ 0xa5);
''' + part
src = src[:start] + new + src[end:]
# Cut filesystem-based original item input/report. Native fixture directly installs
# local zeroed NfcPeer and generated identifiers; no app image or captured data.
src = src[:src.index('int nfcpeer_open(Emu *e,')]
assert 'nfc_tap_' not in src and 'fopen(' not in src
Path(sys.argv[2]).write_text(src)
