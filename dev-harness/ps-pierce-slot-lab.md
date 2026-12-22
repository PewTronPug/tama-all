# P’s Love & Melody Deco Pierce: private native slot acceptance

[Bandai's Love & Melody Set](https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112781857000)
documents the removable Deco Pierce adding a café destination, additional
characters, games and items. The first intended acceptance verifies only native pack
detection and the new café destination, not a transformation/extra item
mapping or all other Pierce packs. The product page does not publish the
electrical interface, addresses, timing, protocol or a redistribution grant.

The lawful Color archive (`normal-color/color-clock-source.tar.gz`, SHA-256
`b37a61d88dc39425ac915f84d08099d4b1ed160627460f6e53176819f2098209`)
contains S1C33 `tc_profile.c`, `tc_periph.c`, `tc_mem.c` and the existing
native firmware flash/checkpoint path. `tc_periph.c` has alternate
conditional `TC_IRLINK` host callbacks; these are IR only. No distinct
Pierce slot detect, power, chip-select, bus endpoint, or insertion model
was found in those archived files. The exact shipped Color WASM ABI
enumerates `color_open/save/restore/tick` etc.; no Pierce/removable bus
endpoint exists there. Other models' card/NOR, figure and IR endpoints
are not a substitute. The physical SPI chip is now documented below;
its guest register/pin selection remains unmapped. Existing generic firmware flash/CCP1 or staged
Pierce pack previews do not demonstrate slot detection.

A separate source audit found no explicit Pierce peripheral in either the
[Paramix S1C33 core at 8f7c6a6](https://github.com/mameise/Paramix-Studio/tree/8f7c6a61a9eedf2d5f9b7ceba197385dd153255f/emu/src/core)
or the [tamaemu core at 7a068d0](https://github.com/maragotchi/tamaemu/tree/7a068d0dc8a19cb72b5d3b62e1a20dc7e0bf6ce9/src).
This does not establish that unknown memory accesses cannot be slot-related.
The first useful capture is a paired differential measurement from the
same authorized receiver: empty boot, known-good physical pack insertion,
stable idle and native detection, then removal back to empty. Record the
receiver/pack revisions, placement and power transitions, observed signals
and timestamps, and corroborating native menu observation. Keep raw
captures local. Identify the exact guest MMIO mapping and observed timing rather
than assuming that a pin or IRQ belongs to another model’s slot.

The runner is fixture-ready for the **future measured native** slot
adapter. Require a lawfully available known-good exact Love & Melody
pack, exact matching P’s firmware/region revision, a reviewed native
slot insertion/removal/power/bus capture, and a disposable native receiver
with fresh save/reopen/rollback. Do not use JPEG/IR files or CCP1 saves
as cartridge input. Use a new idle slot first. Occupied replacement is
hard-fail unless actual native source confirms no active-pet dependency
and an independent explicit approval for that isolated slot is recorded.
Any change to the reviewed slot revision aborts. Unknown pet dependency
also fails closed. No live save or ordinary player is exposed.

Observe no café before inserting, native slot detection and café after
the insertion, then the same after cold reload in a fresh guest with the exact pack reattached via the independently captured native slot protocol and observed bus/detect. Preserve
the actual displaced checkpoint and restore the exact original into a
second fresh instance, reproducing the original slot/media state and
absence of café. Termination/cancel always discards private guests.
Run `node --test dev-harness/ps-pierce-slot-lab.test.mjs` for generated
contract tests only; this does not establish a hardware signal, a
physical media layout or an actual guest pass. No proprietary content,
wire capture or save is distributed; no lock is changed.


## Documented chip boundary (not the guest slot)

[Mr. Blinky’s original Pierce hardware pinout and chip identification](https://github.com/MrBlinky/tamadumper/blob/master/pinout-chipinfo.txt) identifies a GD25Q20-family serial NOR part and the physical clock/select/data/power signals. [GigaDevice’s GD25Q20C product page](https://www.gigadevice.com/product/flash/spi-nor-flash/gd25q20c) and its [manufacturer DS-00276 Rev.1.9 datasheet, mirrored by Endrich](https://www.endrich.com/Datenbl%C3%A4tter/Aktive%20Komponenten/DS-00276-GD25Q20C-Rev1.9.pdf) document the 2-Mbit family geometry and standard serial read/identification/status transactions. The exact revision in a given retail Pierce still needs independent identification.

`ps-pierce-spi-fixture.c` implements a limited deterministic read-only bit-clock chip component (not a whole flash controller): generated fixed data, chip selection/power reset, read and fast read address/dummy boundary, family identification and idle status. Unsupported or mutating commands and out-of-capacity accesses are refused; no security registers or external media, no write/erase capability, no arbitrary pack bytes, and no live storage. `ps-pierce-spi-generated.wasm` is compiled software, not a ROM/dump, SHA `612c4535a278ec7f424ca2149233688030ab04c118d1d5782dabb3f4b23e9176`; two exact builds match. Node and cloud Chromium/Linux WebKit tests exercise the actual isolated WASM component, including independent instances, partial/power cancellation and sequential read position. This narrows the missing hardware work to the exact P’s guest driver/MMIO mapping, insertion detection, timing and retail pack acceptance. Do not count it as a real slot guest, a verified physical protocol capture or any unlocked transfer. Keep the isolated gate closed.

### Separate archived native P’s SIO route (Dec 21)

The independent [Tamacube 051a6523 peripheral source](https://github.com/maragotchi/tamacube/blob/051a652308737c4a21d20c64f2577df758bd77bb/firmware/tama/src/core/inc/periph.h) now documents an actual P’s serial byte pipe and active-low select at `0x30038c` bit 4, a word TX path `0x301704` and RX `0x301700`. Its upstream emulator uses a different observed/test chip ID than the GD25Q20C family reference, so the exact retail part and its firmware-specific identification must be measured rather than assuming either one works. No upstream ROM alteration or retention bypass is used. Functional register facts inform a separate source-only generated adapter; its actual retail device behavior is not inherited.

`ps-pierce-native-build.sh` uses the exact existing archived Color source in a temporary build, inserts only the isolated test-only P’s select/SIO hook, renames unrestricted save/restore internally, and exports only generated fixture operations. The hardcoded generated 8 MiB firmware has known SHA; no ROM or media input is exposed. This native model refuses iD L (even with the same generated ROM digest), unselected traffic, writes, selected eject, and any checkpoint while attached or faulted. A clean eject permits the original generated CCP1. The reference read chip is intentionally read-only and does not claim the retail P’s link/mark write sequence. The exact native fixture SHA `b7e16ba63de02c03c5aec8a0a1b54abd375279b71cccd869eee4c22ca410cd30` is pinned; two builds match. Test Node and browser actual WASM (`TAMA_TEST_NATIVE=1` in `ps-pierce-spi-browser.py`). This establishes a generated native MMIO bridge in the isolated archived core, not a retail stock guest run or general compatibility. The slot/transfer gate stays closed pending authorized original P’s menu/insert/removal observations, exact pack identity and cold reload/rollback. The ordinary Color and IR binaries are unchanged by this new candidate.

Pre-open hardening: the earlier generated native fixture mistakenly reported selected/detach success before creating its native guest because both pointers were null. Root reproduced `state=1`, `detach=1` on the exact earlier WASM. The native hook and its only exposed fixture API now reject every pre-open attach/select/byte/detach/save; state is detached. Rebuilt twice at exact SHA `daa81f10ac997085303165047ff0cd6e33543cadfa553cf764981171047641fb`; Node 2/2 and both actual browser WASM probes pass. Retail lock unchanged.

### Volatile generated program/erase path (separate fixture)

The previously pinned read-only binary is unchanged (same SHA); an opt-in
build of the test-only native SIO bridge, `PIERCE_GENERATED_MUTABLE=1`, now
exercises standard ordinary serial NOR commands 06/04 (write enable/disable),
02 (page program) and 20 (4 KiB erase), plus status and reads. This has
generated data only, no external pack loader, no write route to normal guest
storage, no OTP/security access, and no public runtime import. Synthetic busy
ticks are deliberately not retail timings. Generated tests prove WEL/WIP,
NOR bit clearing, page wrap, erase boundary, independent instances, same
card retention on clean power-cycle, fresh instance isolation, and faulted
or busy eject quarantine. The exact guest CCP1 header shows neither internal
NOR sectors nor overlay records after card operations; it is not guest
menu/pet/DLC acceptance or persistent retail-card media. P’s and iD L stay
separate. Two native WASM builds match SHA
`c2a98c3d4a15cbfed44fb727c672dbf45050dc8a465914f1b91b32317ef79c56`.
Node and actual cloud Chromium/Linux WebKit run the same generated fixture.
The retail lock remains closed: need exact native slot insert/detect capture,
authorized matching P’s firmware and pack, real menu observation, cold
reload and rollback. No software test changes that gate.

### Original media read-only stock diagnostic candidate
The new Dev Harness P's operator admits an exact authorized 8 MiB
P's image, 256 KiB original serial media and independently reviewed
physical identity JSON `ps-original-pierce-readonly-v1`: exact model,
revision, part, firmware and media SHA-256, observed three-byte JEDEC
ID and observed idle status. It does not assume the generated chip ID
or mask protection/status bits; idle WIP/WEL must be zero. Optional
P's-only CCP1 baseline requires an explicit SHA and exact native
recapture. This is a separate pinned browser CPU candidate, not a
release runtime, IR adapter, card writer or DRM/usage override.

The native word SIO pipe at 0x301704, word RX at 0x301700 and active-low
select on 0x30038c bit 4 are isolated to model 13. Only read/fast read,
ID and status are admitted. The actual native SIO RX read counts a
meaningful response; overwritten/unread responses, unknown or mutating
commands including write-enable, out-of-capacity reads and selected
ejection discard. One mount only from exact quiet baseline cycle and
control revision, no active pet replacement. Fresh isolated baseline
and detached post-read CCP1 recaptures compare every byte and hash.
A generated S1C33 CPU program performs one actual input-triggered
read of byte 0x39 from generated card data. It proves the native bus
route and rollback with no original game or DRM content; native C
probes cover WREN and unread/overwrite faults. Both diagnostics remain
separate from P's retail install or IR gate.

`node --test dev-harness/ps-pierce-stock-readonly.test.mjs`, browser
`python -B dev-harness/ps-pierce-stock-browser.py`. Native executable
SHA 95a05b1de07f7b4c3dfead6e5bfddc24bd1e1729a6e240afbf4ac32f17093e20;
generated assertion probe SHA
d422dff79604e89fe4b257526dbf40a8b0e994b2f6090ca7b951b16dfe55bf9c.
No original stock pack or firmware supplied. Real insertion detection,
retail ID/status/driver timing, independent native menu observation
and actual browser cold reload remain required. A real write request is
not silently handled and must not unlock this stock path.

### Actual generated CPU multi-command read path

`ps-pierce-generated-cpu.mjs` executes an independent fixed generated
S1C33 CPU program on the existing exact pinned read-only P’s native
candidate `95a05b1de07f7b4c3dfead6e5bfddc24bd1e1729a6e240afbf4ac32f17093e20`.
CPU initializes its actual calendar, drives CS high, then waits on native
active-low A before the generated medium is mounted. Native SIO TX
0x301704 sends JEDEC (0x9f), status (0x05), read (0x03) across a 256-byte
page, fast read (0x0b, explicit dummy) across a 4 KiB sector, and read of
the final 16 bytes in the 256 KiB medium. All 52 meaningful responses
(48 data + three synthetic ID + one idle status) are read from native
SIO RX 0x301700 and copied by the actual CPU into disjoint guest SRAM.
The test asserts the native PC, RAM cursor, each byte, offered/consumed
counters, both zero internal NOR diff/overlay fields, unchanged full
generated card bytes, and clean eject/media wipe. Native CCP1, LCD,
cycles and CPU are exact after fresh baseline/terminal restore, rollback
and retained displaced state. Baseline cycle368/PC33555526, terminal
cycle37601/PC33556358.

Three actual CPU negative programs demonstrate unread meaningful
response cancellation, WREN (no stock writes admitted), and address
0x40000 out of capacity. Native checkpoint/eject refuses; generated
card remains unchanged and fresh rollback is exact. Input accepts only
the pinned executable and fixed diagnostic case: no arbitrary firmware,
media, checkpoint, foreign iD L or IR runtime. The synthetic chip
identity 12 34 12/status1c is not a claim about a retail GD25Q20.
 
`node --test dev-harness/ps-pierce-generated-cpu.test.mjs`: 5/5.
`python -B dev-harness/ps-pierce-generated-cpu-browser.py`: actual desktop
Chromium/Linux WebKit each 4/4. No stock insert/menu/owner usage write,
and no retail pack persistence or transfer gate is proven.

### Separate volatile generated *actual CPU* program and erase

The read-only stock candidate is unchanged. A new generated-only native
WASM `ps-pierce-native-cpu-mutable-generated.wasm` SHA-256
`19c7c6bcd1b64388d255b74a82dcf5c79b879e2dbc7ca4c376fb52eca6d1997a`
builds from the same archived Color source and existing isolated volatile
serial NOR component. `PIERCE_GENERATED_CPU_MUTABLE=1` selects the exact
fixed generated S1C33 programs (Python generator embeds instruction words
and each exact generated ROM SHA). Build:
```
PIERCE_GENERATED_CPU_MUTABLE=1 ZIG=/path/to/zig-0.15.2 \
  bash dev-harness/ps-pierce-native-build.sh /tmp/pierce-cpu.wasm
```
Two builds using Zig 0.15.2 from the documented PyPI wheel in the Party
diagnostic matched exactly. This build exports no arbitrary ROM, media,
host chip-select or host SIO byte operation; one of two fixed generated
programs is chosen internally. New APIs are not exposed in the existing
stock/read-only or previous generated host-probe binaries. No protection
bits, ownership, OTP, usage state, proprietary pack, or retail content.

Actual S1C33 instructions control native CS/SIO and read and store
every result in generated guest SRAM. The CPU checks original data,
WEL2, program WIP, still-busy and completion state, page-wrap bits
at 0x1ff/0x100 without changing 0x200, programs FF again without
turning a clear bit back to one, then erases the first 4 KiB sector
while the adjacent sector remains unchanged. The host advances only
the **synthetic** component busy clock between native A-release/press
guest gates; this is intentionally not calibrated real SPI or retail
timing. Entire fixed volatile medium is compared at every phase.
The 20 exact guest-native response bytes are
`0,173,82,81,2,1,1,0,0,2,81,1,0,0,1,1,0,255,255,67`.
Native CPU baseline cycle368/PC33555526 and terminal cycle10690/PC33556794.
The same instance's generated medium retains writes on clean detach and
reseat, while a fresh instance starts with the independent original
pattern. This is **not durable real media persistence**; detached CCP1
contains guest state only and no ordinary NOR diff or overlay. Fresh
native CCP1, LCD, PC and cycle match exactly for baseline and terminal,
rollback and displaced retention. Actual guest write without WEL and
cancel during busy program quarantine and preserve original synthetic
media; no checkpoint of an attached/faulted device.

`node --test dev-harness/ps-pierce-generated-cpu-mutable.test.mjs`: 4/4;
combined existing/new Pierce regression 19/19. Actual
`python -B dev-harness/ps-pierce-generated-cpu-mutable-browser.py`:
desktop Chromium and Linux WebKit each 3/3. This is generated CPU
electrical component behavior, not stock owner-name/usage writing or
menu acceptance. Real stock and independently reviewed slot capture,
proper retail timing/identity, native menu result and persistence remain
required. All retail gates stay closed.
