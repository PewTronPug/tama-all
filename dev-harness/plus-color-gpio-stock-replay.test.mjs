import {test} from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
import {openDisposablePlusGpio} from './plus-color-gpio-browser-runtime.mjs';
import {parsePlusColorGpioCapture,inspectAuthorizedPlusColorGpio} from './plus-color-gpio-stock-replay.mjs';
const binary=await readFile(new URL('./plus-color-gpio-native-disposable.wasm',import.meta.url));
const firmware=new Uint8Array(0x400000);new DataView(firmware.buffer).setUint32(0,0x00c00400,true);
const hash=b=>createHash('sha256').update(b).digest('hex'),firmwareSha256=hash(firmware);
const json=x=>new TextEncoder().encode(JSON.stringify(x));
const probe=await readFile(new URL('./plus-color-gpio-stock-generated-probe.wasm',import.meta.url));
assert.equal(hash(probe),'c54e32ddeb519c0920c3d2b466cdc94ab945876361b1d3fb41cfc8f572c0c58a');
const {instantiateAssertWasi}=await import('./assert-wasi-fixture.mjs');
const {instance:{exports:e}}=await instantiateAssertWasi(probe);
e._initialize();
const view=(at,n)=>new Uint8Array(e.memory.buffer,at,n);
view(e.color_rom(),firmware.length).set(firmware);view(e.color_digest(),32).set(Buffer.from(firmwareSha256,'hex'));
assert.equal(e.plus_gpio_open(),1);e.plus_fixture_prepare();
const baseline=view(e.color_blob(),e.plus_gpio_save()).slice();
assert.equal(String.fromCharCode(...baseline.subarray(0,4)),'CCP1');
const pane=await openDisposablePlusGpio({binary,firmware,review:{model:'pluscolor',firmwareSha256,traceSha256:'1'.repeat(64)},disposableConsent:true});
pane.restore(baseline);const initial=pane.cycles();pane.tick(100);const end=Number(pane.cycles()-initial);pane.free();
const trace={schema:'pluscolor-measured-gpio-receive-v1',model:'pluscolor',format:'CCP1',firmwareSha256,baselineSha256:hash(baseline),steps:[{op:'edges',at:0,edges:[{at:2,high:false},{at:4,high:true}]},{op:'tick',at:0,amountUs:100,after:end},{op:'drained',at:end,observed:2}]};
function opts(t=trace){const capture=json(t);return {binary,firmware,baseline,capture,authorized:true,review:{model:'pluscolor',format:'CCP1',revision:'GENERATED ONLY',firmwareSha256,baselineSha256:hash(baseline),captureSha256:hash(capture)}};}
test('actual native CPU with no GPIO read cannot claim complete receipt',async()=>{await assert.rejects(inspectAuthorizedPlusColorGpio(opts()),/not sample|missed an edge/);});
test('refuse cross-model, forged digest, cancellation and incorrect baseline',async()=>{
 await assert.rejects(inspectAuthorizedPlusColorGpio({...opts(),review:{...opts().review,model:'idl'}}),/Distinct authorized/);
 await assert.rejects(inspectAuthorizedPlusColorGpio({...opts(),review:{...opts().review,captureSha256:'2'.repeat(64)}}),/digest mismatch/);
 const c=new AbortController();c.abort();await assert.rejects(inspectAuthorizedPlusColorGpio({...opts(),signal:c.signal}),/Canceled/);
 const wrong=baseline.slice();wrong[0]=0;await assert.rejects(inspectAuthorizedPlusColorGpio({...opts(),baseline:wrong}),/Cross-model/);
});
test('strict native trace group bounds and closure',()=>{
 assert.equal(parsePlusColorGpioCapture(json(trace)).pulses,2);
 for(const edit of [t=>t.steps.pop(),t=>t.steps[0].edges[0].high=true,t=>t.steps[2].observed=1,t=>t.steps[1].after=3,t=>t.steps[0].at=1,t=>t.steps.splice(1,0,{op:'keys',at:0,mask:2})]){
  const t=structuredClone(trace);edit(t);assert.throws(()=>parsePlusColorGpioCapture(json(t)));
 }
});
test('SYNTHETIC TEST ONLY: actual Plus Color CPU repeatedly samples measured GPIO edges; exact fresh and rollback',async()=>{
 const {generatedPlusColorGpioPollingFirmware}=await import('./s1c33-generated-ir-fixtures.mjs');
 const fw=generatedPlusColorGpioPollingFirmware(),sha=hash(fw);
 const {instance:{exports:x}}=await instantiateAssertWasi(probe);x._initialize();const v=(p,n)=>new Uint8Array(x.memory.buffer,p,n);
 v(x.color_rom(),fw.length).set(fw);v(x.color_digest(),32).set(Buffer.from(sha,'hex'));assert.equal(x.plus_gpio_open(),1);x.plus_fixture_prepare();const cp=v(x.color_blob(),x.plus_gpio_save()).slice();
 const g=await openDisposablePlusGpio({binary,firmware:fw,review:{model:'pluscolor',firmwareSha256:sha,traceSha256:'0'.repeat(64)},disposableConsent:true});try{g.restore(cp);const start=g.cycles();g.tick(100);const after=Number(g.cycles()-start);
  const t={...trace,firmwareSha256:sha,baselineSha256:hash(cp),steps:[{op:'edges',at:0,edges:[{at:200,high:false},{at:1000,high:true}]},{op:'tick',at:0,amountUs:100,after},{op:'drained',at:after,observed:2}]},capture=json(t);
  const result=await inspectAuthorizedPlusColorGpio({binary,firmware:fw,baseline:cp,capture,authorized:true,review:{model:'pluscolor',format:'CCP1',revision:'GENERATED ONLY',firmwareSha256:sha,baselineSha256:hash(cp),captureSha256:hash(capture)},fixtureMode:'synthetic'});
  assert.equal(result.receipt.stamp,'SYNTHETIC TEST ONLY');assert.equal(result.receipt.observedEdges,2);assert(result.receipt.freshNativeCheckpointExact&&result.receipt.rollbackNativeCheckpointExact&&result.receipt.checkpointChanged);assert(!result.receipt.guestVerified&&!result.receipt.unlocks);assert.deepEqual(result.beforeFrame,result.rollbackFrame);
 }finally{g.free();}
});
