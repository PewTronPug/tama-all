import {writeFileSync} from 'node:fs';
import {registry} from './registry.mjs';
import {assetManifest} from './asset-manifest.mjs';
import {actionGuide} from './action-guide.mjs';

// Reviewed against the Classic Guides candidate. Update only on measured evidence.
const rows={
 paradise:['Partial','Native My Lab entry/same-slot return; local craft, jobs, Lab Log, pack previews','Existing Lab navigation/save handshake only; no general guest writer','P-COM breeding, planet visits, unlock journal, gifts, sprite/price editor, sourced shop/sticker dataset, version-specific flash utility'],
 on:['Partial','Existing Wallpapers/PNG items/MyMeets/points/Star Trail; local park and Station previews','Existing Studio routes and edition-limited writer only','Supported-item parity, in-game receipt/install result per edition and stock Station persistence'],
 ps:['Partial','Editable saved creator designs, local points and games, Pierce drawer and local JSON pack preview','No live IR or Pierce slot','Complete Pocket Designer lifecycle and verified native JPG intake'],
 idl:['Partial','Distinct Atelier categories and local pack validation','No live IR','Known-good iD L download import/receipt/reload. No photo or movie content'],
 id:['Partial','Distinct Atelier including local photo/movie categories','No live IR','Standard and three iD-specific stock flows independently verified'],
 fouru:['Partial','Touch Cards, local touch rewards/milestones, profile/pack previews','No live NFC','Full local catalog/code workflow, verified 4U model-specific import, NFC receipt and reload'],
 fouruplus:['Partial','Separate 4U+ local schema, card and touch previews','No live NFC','Full 4U+-only local catalog and independent fixture; no 4U bytes reused'],
 pluscolor:['Partial','Local bank, market, Pet House and wheel','No live IR/points writer','Source-backed reference code catalog and stock Home Deka transfer fixture'],
 smart:['Partial','Local virtual card/Station previews and eight read-only Bandai card summaries','No live card/DLC writer','Complete source-backed contents per card; active-slot safety and receipt/reload'],
 pix:['Partial','Local reward/playdate QR previews and library; existing opt-in camera independent','No Companion stock-code injection','Item/Playdate/Profile parity, active scan acceptance plus reward/reopen'],
 pixparty:['Partial','Separate Party items and playdate preview rules','No Companion stock-code injection','Separate profile/QR parity and Party-specific optical/reload evidence'],
 tamago:['Partial','Local figure rack/arcade/rewards','No live figure slot','Source-backed contents, accurate edition/power/slot result and reload'],
 friends:['Partial','Local Dream Town, jewelry designs and saveable Bump drafts','No live Bump','Verify stock-specific gift/text and durable receipt, never use 4U'],
 p1:['Yes','Read-only Gen 1 guide and local notes','None: no exposed live-stat hook claimed','No transfer port. Exact licensed offline chart art still absent'],
 p2:['Yes','Read-only Gen 2 guide and local notes','None: no exposed live-stat hook claimed','No transfer port. Exact licensed offline chart art still absent']
};
const devices=Object.values(registry);
if(Object.keys(rows).length!==15||devices.some(d=>!rows[d.id]))throw Error('Incomplete device review');
const out=['# Companion implementation completeness audit','','Baseline: private Classic Guides candidate. This is not a release or a claim that all listed workflows are present. “Yes” in the Classic rows covers the local archive workflow, not artwork or live statistics. Exact public art references excluded from local distribution are counted separately.','','| Device | Implemented? | Present now | Existing game hook | Locked actions | Local / online-ref / no match | Remaining |','|---|---|---|---|---:|---|---|'];
let totals=[0,0,0],locks=0;
for(const {id,name} of devices){
 const [status,present,hook,remaining]=rows[id],items=assetManifest[id].items;
 const t=[items.filter(x=>x.art).length,items.filter(x=>!x.art&&x.reference).length,items.filter(x=>!x.art&&!x.reference).length];
 const n=actionGuide[id]?.length??0;locks+=n;t.forEach((v,i)=>totals[i]+=v);
 out.push(`| ${name} | ${status} | ${present} | ${hook} | ${n} | ${t.join(' / ')} | ${remaining} |`);
}
if(locks!==22)throw Error('Re-audit transfer locks');
out.push('',`**Totals:** ${devices.length} workspaces; ${locks} real transfer locks; ${totals[0]} licensed local images, ${totals[1]} exact reference-only entries and ${totals[2]} entries without a verified match. No newly copied public art.`,
 '', '## Verification layers', '',
 '- Classic Guides evidence: 66 Node checks, all 15 workspaces and all 22 explanatory locks in 390 × 844 Linux WebKit, and a warm replacement followed by a cold offline restart (224 refused network requests). Both Classic guides stayed separate. P’s draft and Pix Party QR PNG survived exactly, and native My Lab returned to the same Paradise slot without starting a game.',
 '- Earlier non-stock suites checked local backup and undo, generated adult RTC settings and short Paradise shadow replay, camera consent/cleanup, licensed art and original My Lab/Meets routes. The existing Meets / On guest writer is not covered by the new locked-action tests.',
 '- Synthetic state checks are not actual guest save/export parity. Stock CCP1/4UQ1/T7P1/NOR checkpoints and long closed-app RTC require authorized disposable stock fixtures. See [all per-action fixture gates](companion-verification.md) and [asset reasons and paths](companion-missing-assets.md).',
 '- Physical iPhone Safari layout and touch remain pending. The separate BLE milestone requires two physical iPhones with matching signed builds, registered UDIDs and Bluetooth usage strings; after installation verify Bluetooth toggling and foreground discovery, a single unique inventory-updating gift, and a complete playdate followed by clean session finish. No generated, Linux, same-browser or metadata test qualifies.',
 '- For candidate comparisons, use the exact git file list and command logs supplied with the baseline patch. [Workflow acceptance checklist](companion-parity-acceptance.md).','');
writeFileSync(new URL('../docs/companion-completeness-audit.md',import.meta.url),out.join('\n'));
