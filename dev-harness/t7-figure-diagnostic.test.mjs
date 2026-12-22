import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
import {openTamaGoFigureDiagnostic} from './t7-figure-diagnostic.mjs';import {openDisposableTamaGoFigure} from './t7-figure-browser-runtime.mjs';
const binary=await readFile(new URL('./t7-figure-native-disposable.wasm',import.meta.url)),firmware=new Uint8Array(655360),media=Uint8Array.of(7,9);
new DataView(firmware.buffer).setUint16(0x3ffc,0x4000,true);const hash=b=>createHash('sha256').update(b).digest('hex');
async function fixture(){
 const review={mode:'generated',model:'tamago',revision:'Generated no stock',firmwareSha256:hash(firmware),figureSha256:hash(media),figureType:1,captureSha256:'1'.repeat(64)};
 const guest=await openDisposableTamaGoFigure({binary,firmware,review,disposableConsent:true});let baseline;try{baseline=await guest.capture();}finally{guest.free();}
 review.baselineSha256=hash(baseline);
 const capture=new TextEncoder().encode(JSON.stringify({schema:'tamago-figure-generated-v1',model:'tamago',revision:review.revision,figureType:1,figureSha256:review.figureSha256,firmwareSha256:review.firmwareSha256,baselineSha256:review.baselineSha256,reference:'Generated fixture only'}));review.captureSha256=hash(capture);
 return {binary,firmware,baseline,media,capture,review,authorized:true};
}
test('actual native generated isolated figure baseline, insert, cold reattach, rollback',async()=>{
 const args=await fixture(),g=await openTamaGoFigureDiagnostic(args);
 try{assert.equal(g.frame().length,48*31*4);assert.throws(()=>g.tick(1),/Generated/);await assert.rejects(g.insert(),/baseline/);
  g.observeBaseline('Generated empty baseline, no guest observation');assert.equal((await g.insert()).stage,'inserted');assert.throws(()=>g.displaced(),/rollback/);
  g.observeInserted('Generated native attached only');assert.equal((await g.cold()).stage,'cold');g.observeCold('Generated cold reattachment only');assert.equal((await g.rollback()).stage,'rollback');const r=g.observeRollback('Generated restored baseline');
  assert.equal(r.stamp,'SYNTHETIC TEST ONLY');assert.equal(r.stage,'complete');assert(!r.guestVerified&&!r.unlocks);assert.deepEqual(g.displaced(),args.baseline);
 }finally{g.close();}assert.throws(()=>g.frame(),/closed/);
});
test('foreign model, malformed capture, bad media and canceled diagnostic refused',async()=>{
 const a=await fixture();await assert.rejects(openTamaGoFigureDiagnostic({...a,review:{...a.review,model:'friends'}}),/Friends/);
 await assert.rejects(openTamaGoFigureDiagnostic({...a,media:Uint8Array.of(8)}),/digest mismatch/);
 await assert.rejects(openTamaGoFigureDiagnostic({...a,review:{...a.review,mode:'authorized-stock-diagnostic'}}),/matching figure capture/);
 const c=new AbortController();c.abort();await assert.rejects(openTamaGoFigureDiagnostic({...a,signal:c.signal}),/Canceled/);
 const oversized=new Uint8Array(512*1024+1);Object.defineProperty(oversized,'length',{value:1});await assert.rejects(openTamaGoFigureDiagnostic({...a,capture:oversized}),/bounded/);
});

test('live cancellation discards actual generated fixture even while idle',async()=>{
 const a=await fixture(),controller=new AbortController(),g=await openTamaGoFigureDiagnostic({...a,signal:controller.signal});
 g.observeBaseline('Generated no game');await g.insert();controller.abort();assert.equal(g.receipt.stage,'discarded');assert.throws(()=>g.frame(),/Canceled|closed/);assert.throws(()=>g.displaced(),/Canceled|closed/);
});
