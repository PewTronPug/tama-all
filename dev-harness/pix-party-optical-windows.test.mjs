import test from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runPixPartyTamacubeGenerated} from './pix-party-tamacube-candidate.mjs';
import {comparePartyCapWindows,observePartyOpticalWindows} from './pix-party-optical-windows.mjs';
test('actual generated Thumb CAP completion does not distinguish photo from scan',async()=>{
 const binary=await readFile(new URL('./pix-party-tamacube-generated.wasm',import.meta.url));
 const r=await runPixPartyTamacubeGenerated(binary), t=r.capTrace;
 const comparison=comparePartyCapWindows(t,t);
 A(comparison.sameTopology); A.equal(comparison.referenceEvents,6); A(!comparison.stockScanVerified);
 A(r.traceNonInterference.canonicalGuestStateExact&&r.traceNonInterference.fullFlashExact);
 A.throws(()=>comparePartyCapWindows(t,{...t,truncated:true,dropped:1}),/Incomplete/);
 A.throws(()=>comparePartyCapWindows(t,{...t,count:1,records:[{cycle:'0',address:'0x40026000',event:'write'}]}),/Invalid/);
});
test('stock operator requires authorized firmware and an independently reviewed four-window plan',async()=>{
 await A.rejects(observePartyOpticalWindows({authorized:true,firmware:new Uint8Array(0x800000),firmwareSha256:'f'.repeat(64),plan:[]}),/four/);
});
test('four shared native generated windows preserve state, LCD, flash and diagnostics at all cuts',async()=>{
 const {observeGeneratedPartyOpticalWindows}=await import('./pix-party-tamacube-candidate.mjs');
 const binary=await readFile(new URL('./pix-party-tamacube-generated.wasm',import.meta.url));
 const r=await observeGeneratedPartyOpticalWindows(binary);
 A.equal(r.exactCuts,4);A.deepEqual(r.nativeEvents,[6,0,0,0]);A(!r.stockScanVerified&&!r.unlocks);
 await A.rejects(observeGeneratedPartyOpticalWindows(binary,{overflow:true}),/Incomplete/);
 const c=new AbortController();const aborted=observeGeneratedPartyOpticalWindows(binary,{signal:c.signal});c.abort();
 await A.rejects(aborted,/canceled/);
});
test('same idle/cancel frame is valid only with a separate real-input return window, not interchangeable photo/scan',async()=>{
 const {validatePartyOpticalPlan}=await import('./pix-party-optical-windows.mjs');
 const p=['Idle / no camera','Normal photography (operator label)','QR scan menu (operator label)','Native return / cancel'].map((label,i)=>({label,frameSha256:['a','b','c','a'][i].repeat(64),masks:i?[i,0]:[0]}));
 A.equal(validatePartyOpticalPlan(p).length,4);
 A.throws(()=>validatePartyOpticalPlan(p.map((v,i)=>i===2?{...v,frameSha256:p[1].frameSha256}:v)),/distinct/);
 A.throws(()=>validatePartyOpticalPlan(p.map((v,i)=>i===3?{...v,masks:[0]}:v)),/released/);
});
