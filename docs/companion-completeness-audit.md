# Companion implementation completeness audit

Baseline: private Classic Guides candidate. This is not a release or a claim that all listed workflows are present. “Yes” in the Classic rows covers the local archive workflow, not artwork or live statistics. Exact public art references excluded from local distribution are counted separately.

| Device | Implemented? | Present now | Existing game hook | Locked actions | Local / online-ref / no match | Remaining |
|---|---|---|---|---:|---|---|
| Paradise | Partial | Native My Lab entry/same-slot return; local craft, jobs, Lab Log, pack previews | Existing Lab navigation/save handshake only; no general guest writer | 4 | 0 / 4 / 4 | P-COM breeding, planet visits, unlock journal, gifts, sprite/price editor, sourced shop/sticker dataset, version-specific flash utility |
| iD L | Partial | Distinct Atelier categories and local pack validation | No live IR | 1 | 0 / 0 / 9 | Known-good iD L download import/receipt/reload. No photo or movie content |
| 4U | Partial | Touch Cards, local touch rewards/milestones, profile/pack previews | No live NFC | 1 | 0 / 3 / 0 | Full local catalog/code workflow, verified 4U model-specific import, NFC receipt and reload |
| Meets / On | Partial | Existing Wallpapers/PNG items/MyMeets/points/Star Trail; local park and Station previews | Existing Studio routes and edition-limited writer only | 1 | 0 / 0 / 11 | Supported-item parity, in-game receipt/install result per edition and stock Station persistence |
| P’s | Partial | Editable saved creator designs, local points and games, Pierce drawer and local JSON pack preview | No live IR or Pierce slot | 2 | 1 / 5 / 7 | Complete Pocket Designer lifecycle and verified native JPG intake |
| iD | Partial | Distinct Atelier including local photo/movie categories | No live IR | 4 | 0 / 0 / 12 | Standard and three iD-specific stock flows independently verified |
| 4U+ | Partial | Separate 4U+ local schema, card and touch previews | No live NFC | 1 | 0 / 0 / 2 | Full 4U+-only local catalog and independent fixture; no 4U bytes reused |
| Plus Color | Partial | Local bank, market, Pet House and wheel | No live IR/points writer | 1 | 0 / 0 / 4 | Source-backed reference code catalog and stock Home Deka transfer fixture |
| Original P1 | Yes | Read-only Gen 1 guide and local notes | None: no exposed live-stat hook claimed | 0 | 0 / 1 / 0 | No transfer port. Exact licensed offline chart art still absent |
| P2 / Gen 2 | Yes | Read-only Gen 2 guide and local notes | None: no exposed live-stat hook claimed | 0 | 0 / 1 / 0 | No transfer port. Exact licensed offline chart art still absent |
| Tama-Go | Partial | Local figure rack/arcade/rewards | No live figure slot | 1 | 0 / 3 / 0 | Source-backed contents, accurate edition/power/slot result and reload |
| Friends | Partial | Local Dream Town, jewelry designs and saveable Bump drafts | No live Bump | 1 | 1 / 0 / 4 | Verify stock-specific gift/text and durable receipt, never use 4U |
| Smart | Partial | Local virtual card/Station previews and eight read-only Bandai card summaries | No live card/DLC writer | 2 | 0 / 8 / 7 | Complete source-backed contents per card; active-slot safety and receipt/reload |
| Pix | Partial | Local reward/playdate QR previews and library; existing opt-in camera independent | No Companion stock-code injection | 1 | 0 / 0 / 7 | Item/Playdate/Profile parity, active scan acceptance plus reward/reopen |
| Pix Party | Partial | Separate Party items and playdate preview rules | No Companion stock-code injection | 2 | 0 / 0 / 8 | Separate profile/QR parity and Party-specific optical/reload evidence |

**Totals:** 15 workspaces; 22 real transfer locks; 2 licensed local images, 25 exact reference-only entries and 75 entries without a verified match. No newly copied public art.

## Verification layers

- Classic Guides evidence: 66 Node checks, all 15 workspaces and all 22 explanatory locks in 390 × 844 Linux WebKit, and a warm replacement followed by a cold offline restart (224 refused network requests). Both Classic guides stayed separate. P’s draft and Pix Party QR PNG survived exactly, and native My Lab returned to the same Paradise slot without starting a game.
- Earlier non-stock suites checked local backup and undo, generated adult RTC settings and short Paradise shadow replay, camera consent/cleanup, licensed art and original My Lab/Meets routes. The existing Meets / On guest writer is not covered by the new locked-action tests.
- Synthetic state checks are not actual guest save/export parity. Stock CCP1/4UQ1/T7P1/NOR checkpoints and long closed-app RTC require authorized disposable stock fixtures. See [all per-action fixture gates](companion-verification.md) and [asset reasons and paths](companion-missing-assets.md).
- Physical iPhone Safari layout and touch remain pending. The separate BLE milestone requires two physical iPhones with matching signed builds, registered UDIDs and Bluetooth usage strings; after installation verify Bluetooth toggling and foreground discovery, a single unique inventory-updating gift, and a complete playdate followed by clean session finish. No generated, Linux, same-browser or metadata test qualifies.
- For candidate comparisons, use the exact git file list and command logs supplied with the baseline patch. [Workflow acceptance checklist](companion-parity-acceptance.md).
