# Smart acoustic peer boundary: generated native speaker output only

## Source and hardware findings

Bandai's original [Smart instruction manual, p16](https://toy.bandai.co.jp/manuals/files/2585732.pdf?ver=sf7ihb#page=16)
documents a separate Smart-to-Smart flow: choose talk/listen on opposite
devices, align the communication regions within about 5 cm/20 degrees,
ambient noise can prevent connection, and a successful flow takes about
one to one and a half minutes and adds a native friend-list entry.
Its [official FAQ](https://toy.bandai.co.jp/ja/topics/01_16982/) explains
the microphone also supports talking to the pet but does not recognize
words; previous models and Meets Station are incompatible. These facts
do not specify modulation, framing, microphone register, sample rate, or
physical sender/receiver handshake.

Reviewed source `smart-local/smart-rtc-engine-source.tar.gz`, exact SHA-256
`fbff4ebba34bc8f096e1812c2506f17e839f52eb5ad63eacc1179951e0c3eaa1`:
`structural-0533/smart_pc.c` maps SPU control/channel/phase MMIO
0x7B80–0x7FFF through the native synth; `smart_spu.h` implements
sixteen output channels; `smart_lib.c` runs the native SPU clock and
`sm_audio_pop` drains the 48 kHz host PCM ring. The browser surface
`web-engine.c` exposes PCM output and ordinary button/touch input.
The reviewed source contains no native microphone sample ingestion,
acoustic receiver state machine, or calibrated microphone waveform
conversion. In particular, 0x79A2 returns the fixed A2VAL placeholder
(default 0x7000); it is not identified as a microphone register.
The separate TamaSma card SPI 0x7940–0x7947 and internal NOR transport
are not acoustic communication mechanisms. A microphone API on the
web alone would not deliver native Smart peer data.

## Actual generated CPU output proof

The private candidate builds the exact archived source with the original
Smart RTC browser flags. Two fixed generated u'nSP ROM programs write
ordinary native SPU registers and distinct 16/24-word generated sample
loops in native RAM, use the real button poll to start and stop the SPU,
and write actual SPU status to RAM. The generated patterns are not
stock acoustic messages. No host writes SPU registers directly.

Native C, Chromium (cloud desktop), and Linux WebKit each execute both
fixtures and prove actual 48 kHz signed 16-bit PCM output, native CPU
register readback, fresh native mid-synthesis continuation sample-for-
sample, stop/silence, full RTC and NOR equality, prior/displaced state
retention, and cancellation rollback. Each lane has 39 exact compared
PCM samples over eight 100-microsecond native ticks; sample counts
5/5/5/4/5/5/5/5. The output is not silence but also not a real retail
acoustic frame. Guest CPU observations:

| Lane | baseline / active checkpoint / terminal native cycles | native terminal PC | PCM min/max | PCM SHA-256 |
|---|---|---|---|---|
| 0 | 12020 / 36065 / 156049 | 0x919C | -2972 / +2964 | dbabe6077de0dc5dc080e1244309264d70b5fce322a0785bcd2c97a68ff67211 |
| 1 | 12024 / 36075 / 156054 | 0x91BC | -3960 / +3952 | af23deec9fff8f03a09267eba425ff1cd560be5b6f03e6060de232b1ce33b603 |

Native guest RAM words are 0x7000 (unchanged placeholder), SPU
active status 1, stop status 0, 0x7000 again; card stays detached,
NOR phase and revision unchanged. LCD frame export never yielded a
frame, so `lcdCompared:false` is explicit rather than a claim.

The original native state loader clears the host audio queue on restore.
The private diagnostic therefore rejects checkpoint certification while
any host PCM is pending, drains before active checkpoints, and discards
a canceled pending guest before fresh baseline rollback. This is a
generated diagnostic guard, not a production save-format change.
Foreign generated lane baseline, mid and terminal RTC states each
reject before restore using the exact lane-specific sample-loop RAM
and terminator; six direct raw native negatives verify fresh target RTC
serialized bytes remain identical and cycle/status remain zero, followed
by exact correct-lane restore. The browser host additionally binds owned
tokens to SHA-256 and lane; no stock restore or arbitrary imported
checkpoint is exposed.

Run:
```sh
python -B social/native-smart-speaker-review.py ../tama-phase1-private
ZIG=/path/to/zig-0.15.2 bash social/native-smart-speaker-build.sh ../tama-phase1-private /tmp/d2-smart-speaker-final.wasm
python -B social/native-smart-speaker-browser.py /tmp/d2-smart-speaker-final.wasm
```
Generated-only private binary SHA-256
`333232ad9804c363a3bc5f0c8b4c82a79e88b68d980be6e9b88f147ad2cfc07d`.
No compiled binary is shipped or deployed.

## Exact remaining blocking evidence

An independently witnessed original Smart pair is required, with
authorized exact firmware on disposable instances. Record native
idle/talk/listen/connection/friend-list states and both sides'
time-aligned audio/electrical captures, identify the actual microphone
peripheral and its native timing/interrupt/sample semantics from hardware
or reviewed source, then implement the receiver against that evidence.
Only an actual native talk/listen transaction followed by visible
friend-list receipt and exact cold reload/rollback qualifies as retail
peer verification. Speaker PCM output alone is not proof of native
acoustic RX or any actual friend connection. No Smart card/Station gate
or other stock transfer lock is lifted.
