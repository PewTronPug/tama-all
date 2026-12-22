// Rebuild the verification scope from the production registry without opening game data.
import {writeFileSync} from 'node:fs';
import {registry} from './registry.mjs';
import {assetManifest} from './asset-manifest.mjs';
import {actionGuide} from './action-guide.mjs';

const links=sources=>sources.map(({title,url})=>`[${title}](<${url}>)`).join(' · ');
const models=Object.entries(registry);
const out=[
 '# Companion coverage and remaining hardware gates',
 '',
 'This is the test scope, not a release or physical-device sign-off. The new Companion features never write to a guest. Paradise can open the original My Lab emulator; Meets / On still has its separate, existing Meets Studio and Star Trail. Those entry points are not proof of a new transfer. Classics have no hardware transfer feature.',
 '',
 '| Device | Workspace status | New guest actions locked | Bundled photos | Exact online references | No exact image confirmed | Reference sources |',
 '|---|---|---:|---:|---:|---:|---|'
];
for (const [id,d] of models) {
 const {items,sources}=assetManifest[id];
 out.push(`| ${d.name} | ${d.wire?'Local Studio / Simulated':'Read-Only Archive'} | ${actionGuide[id]?.length??0} | ${items.filter(x=>x.art).length} | ${items.filter(x=>x.reference&&!x.art).length} | ${items.filter(x=>!x.reference&&!x.art).length} | ${links(sources)} |`);
}
out.push('', '## Required fixtures by action', '',
 'Use lawful, disposable stock media. Record model and exact edition, the source and target state before the test, native acceptance with the intended effect, rejection of an incompatible input, and the state after cold reload. Exercise interrupted/failed transfer and rollback without modifying the owner’s pet. A generated link test, image decode, UI label, or data in IndexedDB cannot substitute for an in-game receipt. Never share private save media, ROMs, or keys in a report.',
 '', '| Device | Action | Fixture and acceptance |', '|---|---|---|');
for (const [id,d] of models) {
 const rows=actionGuide[id];
 if (!rows) out.push(`| ${d.name} | No transfer port | No stock transfer fixture applicable. |`);
 for (const a of rows??[]) out.push(`| ${d.name} | ${a.title} | ${a.fixture} |`);
}
out.push('', '## Repeat the non-stock checks', '',
 '- `NODE_PATH=/path/to/test-deps/node_modules node --test companion/*.test.mjs`: manifests, edition boundaries, transfer locks, local checkpoints, rollback and stale writes. Test dependencies: `fake-indexeddb` and `linkedom`.',
 '- `WEBKIT_RUN=/path/to/pw_run.sh python companion/action-guide-browser.py`: 390px Linux WebKit workspace states, original Meets Studio and Star Trail routes, and 22 blocked-action receipts.',
 '- `WEBKIT_RUN=/path/to/pw_run.sh python companion/gallery-browser.py`: offline-ready artwork paths, combined availability and category filters, result counts, edition separation, credit, and failed-photo fallback. The test records any off-origin request separately from explicit links.',
 '- `WEBKIT_RUN=/path/to/pw_run.sh python companion/native-lab-return-browser.py`: native My Lab shell, source checks and same-slot return using empty metadata fixtures.',
 '- `NODE_PATH=/path/to/test-deps/node_modules node --test companion/save-isolation.test.mjs`: verifies all 15 Companion backups and Undo, all 22 backend rejects preserving rollback, adult RTC preference isolation, a byte-exact synthetic Paradise replay journal, and identical short replay promotion with a deterministic clock witness, with and without Companion activity. No actual stock guest checkpoint or full-window replay.',
 '- `node --test companion/pix-camera-regression.test.mjs`: denied consent, late-grant cleanup, conversion/disconnect, and disconnect during startup in the existing Pix phone-camera module. Fake media only; no iPhone camera.',
 '- `WEBKIT_RUN=/path/to/pw_run.sh python companion/backup-camera-browser.py`: restore and reload Undo with an edition mismatch, no camera requests, and unchanged synthetic game save/keyring/metadata records. No firmware, actual camera, or guest boot.',
 '', 'A Linux WebKit result is not a physical iPhone/Safari result. Physical Safari layout/touch and the separate signed two-iPhone BLE milestone remain pending. BLE/signing is not required to use the local Companion tabs. A backup snapshot in these checks is a Companion ledger, not a guest checkpoint. Stock RTC catch-up, save export, optical results, and guest transfer persistence need separate hardware or stock acceptance evidence.');
writeFileSync(new URL('../docs/companion-verification.md',import.meta.url),out.join('\n')+'\n');
