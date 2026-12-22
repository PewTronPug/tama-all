import test from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {observeNfcNativeMenuWindows} from './nfc-native-menu-windows.mjs';
const bins={};
for(const model of ['fouru','fouruplus'])bins[model]=await readFile(new URL('./'+model+'-pn512-paced-disposable.wasm',import.meta.url));
const plan=['idle','peer-menu','app-menu','cancel'].map((label,i)=>({label,frameSha256:null,steps:[{mask:i,us:1000},{mask:0,us:1000}]}));
const args={generated:true,authorized:true,plan};
test('distinct 4U and 4U+ real native generated CPU windows preserve exact family checkpoint and LCD with detached PN512',async()=>{
 for(const [model,format] of [['fouru','4UQ1'],['fouruplus','CCP1']]){
  const r=await observeNfcNativeMenuWindows({...args,binary:bins[model],model});
  A.equal(r.format,format);A.equal(r.windows.length,4);
  A(r.windows.every(x=>BigInt(x.cycles)>0n&&x.lcdSamples===2&&x.nativeStateAndLcdExact));
  A(r.detachedPn512&&!r.nativeRfObserved&&!r.nativeReceiveVerified&&!r.unlocks);
 }
});
test('reject cross-family pane, false stock markers and cancellation',async()=>{
 await A.rejects(observeNfcNativeMenuWindows({...args,binary:bins.fouruplus,model:'fouru'}),/identity/);
 await A.rejects(observeNfcNativeMenuWindows({...args,binary:bins.fouru,model:'fouru',generated:false}),/authorized/i);
 const c=new AbortController();const r=observeNfcNativeMenuWindows({...args,model:'fouru',binary:bins.fouru,signal:c.signal});c.abort();
 await A.rejects(r,/canceled/);
});
test('reject mutable accessors before invocation for mask, tick length, frame pin and model',async()=>{
 const base={...args,binary:bins.fouru,model:'fouru'};
 for(const field of ['mask','us','frameSha256']){
  const mutable=structuredClone(plan);let reads=0;
  const target=field==='frameSha256'?mutable[0]:mutable[0].steps[0];
  const first=target[field];
  Object.defineProperty(target,field,{enumerable:true,get(){reads++;return reads===1?first:'changed';}});
  await A.rejects(observeNfcNativeMenuWindows({...base,plan:mutable}),/accessor/);
  A.equal(reads,0);
 }
 let coerced=0;
 await A.rejects(observeNfcNativeMenuWindows({...base,model:{toString(){coerced++;return 'fouru';}}}),/authorized/i);
 A.equal(coerced,0);
});
test('owned plan and executable are not re-read after native asynchronous work starts',async()=>{
 const owned=structuredClone(plan),binary=Uint8Array.from(bins.fouru);
 const run=observeNfcNativeMenuWindows({...args,model:'fouru',plan:owned,binary});
 owned[0].steps[0].us=-1;owned[1].frameSha256='changed';binary[0]=255;
 const r=await run;
 A.equal(r.windows.length,4);A.equal(binary[0],255);
});
