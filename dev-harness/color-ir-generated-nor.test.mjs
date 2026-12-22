import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {proveColorIrGeneratedNor as prove} from './color-ir-generated-nor.mjs';
const binary=new Uint8Array(fs.readFileSync(new URL('./color-ir-native-disposable.wasm',import.meta.url)));
const expected={ps:[0x5a0000,'2856bd90a6557900b056c902614e22629869869dab586e19e42ac9c816041649',1,'60515',0],idl:[0x590000,'fcfc2663bc5dca5881c482375f2c03b41178732d5e11adebd456e389d981dc24',3,'60555',3]};
for(const model of ['ps','idl']){
 for(const fault of ['none','corrupt','truncate','cancel','review-cancel','program-cancel'])test(model+' actual native IR→validated NOR '+fault,async()=>{
  const r=await prove({model,binary,fault}),[offset,sha,n,partialCycle,blocked]=expected[model];assert.equal(r.model,model);assert.equal(r.fault,fault);assert(r.rollbackExact&&!r.stockVerified&&!r.unlocks);
  if(fault==='none'){assert.equal(r.actualNativeTx,96);assert.equal(r.actualNativeRx,96);assert(r.actualNativeValidated&&r.secondExplicitConsent&&r.displacedExact);assert.equal(r.nativeProgrammed,96);assert.equal(r.nativeReadback,96);assert.equal(r.slotOffset,offset);assert.equal(r.overlayBaseField,6532);assert.equal(r.liveOverlay,1);assert.equal(r.terminalPC,4174);assert.equal(r.cycles,'79257');assert.equal(r.barriers,154);assert.equal(r.sha256,sha);}
  if(fault==='corrupt')assert(r.nativeRejected&&r.zeroNorChanges&&r.actualNativeTx===96);
  if(fault==='truncate')assert(r.waitingNative&&r.zeroNorChanges&&r.actualOffered===90);
  if(fault==='cancel')assert(r.rxDiscardOrQuarantine&&r.partialCaptureRefused&&r.actualOffered===15);
  if(fault==='review-cancel')assert(r.actualNativeValidated&&r.explicitConsentDeclined&&r.zeroNorChanges);
  if(fault==='program-cancel'){assert.equal(r.nativePartialProgrammed,n);assert.equal(r.partialCycles,partialCycle);assert.equal(r.blockedBusyCaptures,blocked);}
 });
}
test('strict generated input only, no model or firmware override',async()=>{
 await assert.rejects(prove({model:'id',binary}),/Separate/);
 for(const extra of [{firmware:Uint8Array.of(1)},{payload:Uint8Array.of(1)},{checkpoint:Uint8Array.of(1)}])await assert.rejects(prove({model:'ps',binary,...extra}),/Only generated/);
 const wrong=binary.slice();wrong[0]^=1;await assert.rejects(prove({model:'idl',binary:wrong}),/runtime or reviewed firmware identity/);
 let called=0;await assert.rejects(prove({get model(){called++;return 'ps'},binary}),/accessor/);assert.equal(called,0);
});
