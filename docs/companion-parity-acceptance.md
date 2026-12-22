# Companion parity: integration review checklist

This is a review checklist for the private 15-workspace candidate, not a declaration of full parity, a release, or permission to unlock hardware. Match publicly documented user flows using an independent local implementation and licensed local art. No Web Bluetooth, copied hosted app, vendor backend, remote font or direct sprite hotlink. References can open in a new tab by explicit user choice.

## Reference flows and where to test them

| Workspace | Public reference or existing surface | What to demonstrate |
|---|---|---|
| Paradise | [P-COM Home Lab](https://tamagotchicenter.com/p-com), [Paradise code reference](https://tamagotchicenter.com/paradise), existing native My Lab | Open and return from the original Lab in the same Paradise slot. Test the seven distinct planet records and independent local breeder, item/gift/customizer and code-reference workflows. Local records must not unlock guest characters, consume points or write the game; actual open/save hooks do not prove UART. Show stock-state backup separately from Companion backup. No inferred prices/sticker codes or unsupported edition mapping. |
| Meets / On | [WebMeets](https://tamagotchicenter.com/webmeets), existing Meets Studio and Star Trail | Original Wallpapers, PNG item maker, pack import, account points and Star Trail still open and work. Inspect malformed and wrong-edition pack rejection. Mark staged records separately from an approved writer's install/reload result. The local park and station tabs cannot write guest data. No WebMeets Bluetooth or server dependency. |
| Original Pix | [Pix generator](https://tamagotchicenter.com/pix/) | Three distinct modes: Item, Playdate, Profile. Check category chips, alphabetical search, preview, export and reload. Reject Party-only entries and hosting. Confirm generated local codes are not presented as stock QR. |
| Pix Party | [Pix generator](https://tamagotchicenter.com/pix/) | Same three modes with a separate item/eligibility list. Test the directed Party-to-original invitation rule separately. No camera request on preview or locked transfer, and no frame injection without an active scan and edition-specific verification. |
| 4U | [4U App reference](https://mrblinky.net/tama/4u/app/) | Browse requested item categories. File inspection, local lookup code and reopen must be offline; code is local and not a vendor upload credential. Do not assume that inspecting a JPG identifies its guest payload. Reject foreign model entries and retain local Touch Spot and friend scope. |
| 4U+ | [Bandai 4U+ reference](https://bandai-a.akamaihd.net/corp/press/100000309574505.pdf#page=2) | 4U+-specific pack schema, codes, simulated touches and rollback. Never import a 4U checkpoint or list as 4U+; no guest NFC writes. |
| P’s | [Pocket Designer guide](https://fuzzy-n-chic.com/blogs/news/tamagotchi-ps-pocket-designer) | Confirm creator stages for food, wearables, room/card, shop and game rewards; inspect file previews and test Pierce replacement warning. IR and Pierce locks are independent. |
| iD L | [Bandai iD L manual](https://toy.bandai.co.jp/manuals/files/4543112698575.pdf#page=10) | Filter in every tab and importer against the iD L schema. Photos and movies never appear or import. Stock IR fixture stays separate. |
| iD | [Bandai Home Station+](https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112644640000) | Editor and imports show iD-specific categories. Standard IR, photo dress, background and movie remain four independent locks. |
| Plus Color | [Bandai model reference](https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112562319000) | Verify market, bank, and game operate on local points; published code reference does not edit guest balance. |
| Smart | [Bandai TamaSma reference](https://toy.bandai.co.jp/ja/topics/01_17211/) | Show edition-specific card content counts only when sourced. Occupied virtual slot replacement prompts, local drops remain separate, and no NOR write follows a preview. |
| Tama-Go | [Full figure reference](https://www.tamatalk.com/threads/tamatown-tama-go-figures-complete-list.188899/) | Validate virtual figure replacement/local rewards, no real slot write or account impersonation. |
| Friends | [Friends manual](https://www.manualslib.com/manual/1576735/bandai-tamagochi-friends.html) | Dream Town gift/message/reward ledger survives reopen; verify it does not share 4U state or accept a 4U payload. |
| Original P1 | [Bandai Gen 1 guide](https://tamagotchi-official.com/us/series/original/item/01_200/) | Gen 1 charts/notes survive reload without touching guest; no Transfer to Game. |
| P2 / Gen 2 | [Bandai Gen 2 guide](https://tamagotchi-official.com/us/series/original/item/01_257/) | Gen 2 charts/notes stay separate, with no inferred condition values and no Transfer to Game. |

## Integration gate

1. Identify the exact base and which Companion patch is already applied. Do not transplant a full cumulative patch over an active Codex diff. Compare the limited diffs and begin on a clean, isolated branch; no public release from this comparison.
2. Assert 15 distinct workspaces, 22 explanatory locked receipts, no transfer in either Classic Archive, and zero game writes on browsing, staging, clicking a lock, or restoring a Companion backup. Require matching stock evidence before enabling any one action.
3. Verify phone-width controls, selected-art dimensions, focus, modal and touch target behavior, zero off-origin fetches, and offline reload. Label Linux WebKit independently from direct iPhone Safari and the separate iPhone BLE/signing milestone.
4. Rerun existing independent checks: all-device Companion backup/undo, real My Lab same-slot exit, Pix camera consent, Meets Studio/Star Trail navigation, and scoped RTC/guest-save parity where authorized stock fixtures exist. Generated state probes are not stock proof.

## Separate physical-iPhone gate receipt

Do not fill this from simulator evidence, browser rooms, signing alone, or the older My Lab to Neon isolated observation. A receipt should record:

- Build revision, exact Paradise editions and two physical iPhone models/iOS versions. Confirm both authorized UDIDs are provisioned and the same signed app installs. Record pass/fail without posting UDIDs or signing material.
- Confirm Bluetooth usage strings, toggle Bluetooth off/on after install, then use foreground discovery and pair the two devices. Record timestamps and connection/timeout status.
- Gift: compare sender and target inventories immediately before and after, check expected delta exactly once, then close/reopen the target to confirm persistence. Keep this separate from Playdate.
- Playdate: record the successful handshake, finished playdate and clean session end on both devices. Confirm neither session was stuck and both can return to normal play or reconnect.
- Record distinct results for install, discovery, gift, persistence and playdate. Any failure leaves its gate locked. None of the 22 browser Companion locks are relaxed merely because another transport passed.
