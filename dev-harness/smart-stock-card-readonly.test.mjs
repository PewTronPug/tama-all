import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
import {openSmartStockReadOnly,smartReadOnlyMountAllowed} from './smart-stock-card-readonly.mjs';import {makeGeneratedSmartBank,instantiateSmartCardLab} from './smart-card-browser-runtime.mjs';
const binary=await readFile(new URL('./smart-stock-card-readonly.wasm',import.meta.url)),probe=await readFile(new URL('./smart-stock-card-readonly-probe.wasm',import.meta.url));
const h=b=>createHash('sha256').update(b).digest('hex'),fw=makeGeneratedSmartBank(),media=new Uint8Array(0x20000),capture=new TextEncoder().encode('GENERATED NO STOCK PROOF');
media.set(new TextEncoder().encode('BANDAINTPD_0_0_0TAMASUMA_TIM0000'),0x10);
const review={edition:'Generated test',revision:'Generated diagnostic',firmwareSha256:h(fw),cardSha256:h(media),captureSha256:h(capture)};
const args={binary,firmware:fw,card:media,capture,review,authorized:true};
test('actual native separate read-only stock candidate admits generated identity, refuses unquiet baseline/mount, no card writes or stock proof',async()=>{
 const p=await openSmartStockReadOnly(args);try{
  const s=p.probe();assert.equal(s.chipSelected,true);assert.equal(s.mounted,false);assert.equal(s.guestCycles,'0');await assert.rejects(p.snapshot('baseline'),/quiet empty/i);
  assert.throws(()=>p.mount(s.revision),/First capture/);assert.equal(p.eject(s.revision),false);
  const r=p.receipt();assert.equal(r.cardWrites,0);assert.equal(r.guestVerified,false);assert.equal(r.activePetSafetyVerified,false);assert.equal(r.unlocks,false);
 }finally{p.close();}
});
test('distinguished raw card sizes, exact expected hashes/header/consent and caller mutation guard',async()=>{
 await assert.rejects(openSmartStockReadOnly({...args,authorized:false}),/Confirm exact/);
 const bad=Uint8Array.from(media);bad[0x10]^=1;await assert.rejects(openSmartStockReadOnly({...args,card:bad}),/hash differs/);
 await assert.rejects(openSmartStockReadOnly({...args,card:bad,review:{...review,cardSha256:h(bad)}}),/header not recognized/);
 await assert.rejects(openSmartStockReadOnly({...args,binary:probe}),/hash differs/);
 const mutable={...args,firmware:Uint8Array.from(fw),card:Uint8Array.from(media),review:{...review}},pending=openSmartStockReadOnly(mutable);mutable.card.fill(0);mutable.firmware.fill(0);mutable.review.edition='Foreign';
 const s=await pending;try{assert.equal(s.receipt().edition,'Generated test');assert.equal(s.receipt().cardSha256,review.cardSha256);}finally{s.close();}
});
test('original native generated read-only probe verifies 128K, 1M, 2M cards and write-enable/FIFO fault quarantine',async()=>{
 assert.equal(h(probe),'18278b484e258d4c7e3d1ca3ea996d90e4550d380132ad8b6ae698c120ec3f8d');const mod=await WebAssembly.compile(probe);
 assert.deepEqual(WebAssembly.Module.exports(mod).map(v=>v.name).sort(),['_initialize','memory','web_stock_readonly_probe']);
 for(const size of [0x20000,0x100000,0x200000])for(const fault of [0,1,2]){const {exports:e}=await instantiateSmartCardLab(mod);assert.equal(e.web_stock_readonly_probe(size,fault),1);}
});

test('mount bound to exact baseline cycle/NOR revision and released native controls',()=>{
 const state={revision:1,mounted:false,mountedOnce:false,chipSelected:false,pendingCardBytes:false,internalNorBusy:false,fault:0,guestCycles:'100',norRevision:5},baseline={guestCycles:'100',norRevision:5};
 const opts={state,baseline,expected:1,inputMask:0};assert.equal(smartReadOnlyMountAllowed(opts),true);
 for(const s of [{guestCycles:'101'},{norRevision:6},{mounted:true},{mountedOnce:true},{internalNorBusy:true},{fault:1}])assert.equal(smartReadOnlyMountAllowed({...opts,state:{...state,...s}}),false);
 assert.equal(smartReadOnlyMountAllowed({...opts,inputMask:16}),false);assert.equal(smartReadOnlyMountAllowed({...opts,expected:2}),false);
});
test('generated-only native detached paired restore, displaced recovery, no remount; stock ABI separate',async()=>{
 const {runGeneratedSmartDetachedRestore}=await import('./smart-stock-card-readonly-restore-runner.mjs');
 const generated=await readFile(new URL('./smart-stock-card-readonly-restore-generated.wasm',import.meta.url));
 const r=await runGeneratedSmartDetachedRestore(generated);
 assert.equal(r.stamp,'SYNTHETIC TEST ONLY');assert.equal(r.actualNativeCardRead,true);assert.notEqual(r.baseline.rtcSha256,r.postRead.rtcSha256);assert.equal(r.baseline.norSha256,r.postRead.norSha256);
 for(const phase of [r.displacedFresh,r.rollback,r.recoverDisplaced])assert.deepEqual(phase,{rtcExact:true,norExact:true,cyclesExact:true,cardRemountBlocked:true,repeatedRestoreBlocked:true});
 assert.equal(r.guestVerified,false);assert.equal(r.unlocks,false);
 await assert.rejects(runGeneratedSmartDetachedRestore(binary),/pin/);await assert.rejects(openSmartStockReadOnly({...args,binary:generated}),/hash differs/);
});
