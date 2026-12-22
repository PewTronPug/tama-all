# Plus Color generated native GPIO-to-NOR diagnostic

**SYNTHETIC TEST ONLY.** No physical IR reception/transmission, retail
Home Deka or Station protocol, original item format, stock firmware,
guest inventory/menu result, or production integration. This proves
the actual original 4MiB Plus Color CPU/native input and write boundary
in a fixed generated diagnostic. No stock transfer lock changes.

The separately pinned Plus Color disposable native GPIO binary SHA
`9b111c7906119815374c07acfc703652ceb633bccf2f9c4315fdba3f6458a35f`
and native reviewed-source GPIO input bit5 at `0x300380` were already
used by the four-byte generated receiver. Exact fixed generated ROM
`be661dd66ce6783ddf07713c6f68f86bfc870f062853a2a6f31d947dcb039bdf`,
synthetic timing identity
`56ecaec5cb4e99c21a086e6d97735fb9897c78d1a12159c6d7b2f4bb01e34b28`.
No arbitrary caller firmware/payload/trace/checkpoint, model, or
foreign executable. The short/long 1000/3000 native cycles and 1200
high gap are fixed generated previous diagnostic widths, not
inferred physical timing or a retail protocol.

## Actual native flow

- Native CPU waits for input at cycle400 with zero received/readback
  SRAM and no NOR overlays. The original input hook measures actual
  CPU GPIO reads, refuses any missed edges, and does not invent TX.
- Eight independently drained 32-edge groups (256 actual sampled
  edges) reconstruct the16-byte fixed synthetic record in native
  SRAM. Actual group terminal cycles45200,90000,126400,176800,223600,
  278400,328800,375200. The guest CPU itself computes additive
  checksum1223, observes transmitted1223, then compares the entire
  native-received record against fixed immutable reference. Native
  validation marker161, PC12588596, cycle376000. **No native NOR
  changes before approval** and no readback data.
- Native B approves, and actual CPU runs the original NOR sequence
  from RAM0x1000, takes input only from actual received SRAM and
  writes the separate generated scratch sector at ROM offset
 0x3d0000 (not a stock save-layout assertion). Actual byte reads
  from NOR go to disjoint SRAM0xa00.
- At native halfway boundary cycle376222, exactly8 recorded bytes
  are programmed/read back in the original native live overlay;
  all remaining sector bytes FF and remaining readback bytes zero.
  Guest waits for explicit native C at a quiet byte boundary.
  Native C resumes the same routine. Terminal cycle376423,
  PC4204, marker162; all16 actual native NOR/readback bytes match
  record SHA-256
  `a9c109688028a36eaa33a21e7aa1537bcc5f221264b3d8f3de69640c12e26b56`.
  Native serial CCP1 model15, actual4MiB ROM size and Emu::Overlay
  base/count prove exactly one live native overlay, exact absolute
  scratch base and every neighboring byte unchanged. This is
  **live native overlay, not committed backing flash.**
  Twelve original native checkpoint attempts while flash unquiet
  refused. Fresh native save and LCD recapture exact, independent
  pre-waveform rollback and displaced terminal retained.

## Negatives and rollback

- Corrupt bit changes native received checksum computation to1095
  versus transmitted1223; native CPU marker225, zero NOR writes.
- Recomputed checksum altered body has actual native1095/1095 but
  marker227 from full native CPU exact comparison; zero NOR writes.
- First low edge cancel and two unsampled edges both quarantine;
  active checkpoint refuses. Never reached programming.
- Truncation after14 actual native received bytes leaves CPU
  incomplete and native NOR unchanged.
- Cancel at native B verification wait: all16 valid received,
  no approval or native NOR mutation.
- Cancel at native halfway C wait: original live overlay and readback
  contain exactly8 changed bytes, six native busy/unquiet snapshot
  refusals during the first half; discard incomplete guest and
  restore exact pre-transfer baseline. This cancellation is
  intentionally at a native quiet byte boundary, not a claim that
  an active busy flash operation can be checkpointed.

All cases recover managed disposable native state, not user saves.
Cold fixture export allows only positive internally generated exact
baseline/displaced copies. Cold verifier independently runs the full
generated native proof and compares both supplied byte arrays with
that exact result before native restore. Swapped/corrupt rejects,
exact cold native recapture and LCD. Browser test uses isolated
local-origin IndexedDB and temporary profiles, closes the browser
process, relaunches and verifies. Native saved-byte SHA-256:
baseline `47b16deee2ce720e30143790aaa1e112da9cfe7b514d2472ebb07394d0372561`;
displaced `90fe1a8541fa1924c14ab2287454d667feb1e7da154962185792235a541e167e`.

Commands:
```sh
node --test dev-harness/plus-color-generated-gpio-nor.test.mjs dev-harness/plus-color-generated-gpio-packet.test.mjs dev-harness/plus-color-gpio-browser-runtime.test.mjs
python -B dev-harness/plus-color-generated-gpio-nor-browser.py
```

Actual stock Plus Color firmware, lawfully reviewed physical IR sender
and receiver edge capture, real native menu/item observation,
independent cold reload/rollback remain necessary. Desktop Chromium
and Linux WebKit do not establish physical iPhone Safari acceptance.

Final run: Node16/16 (10 new +6 existing native GPIO regression
checks). Actual desktop Chromium and Linux WebKit each8/8, plus one
separate true browser process-cold reload and two corrupted/swapped
checkpoint refusals per engine.
