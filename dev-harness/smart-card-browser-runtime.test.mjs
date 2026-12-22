import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {openSmartGeneratedCard} from './smart-card-browser-runtime.mjs';
const binary=new Uint8Array(readFileSync(new URL('./smart-card-native-disposable.wasm',import.meta.url)));
test('actual isolated Smart browser runtime on a generated guest distinguishes CS and internal NOR',async()=>{
 const g=await openSmartGeneratedCard({binary,syntheticConsent:true});
 try{
  const p=g.probe();assert(p.chipSelected&&!p.mounted&&!p.internalNorBusy);
  assert.equal(p.cardReads,0);assert.equal(p.nativeCycles,0n);
  assert(!g.mount(p.revision));assert(!g.eject(p.revision));assert.throws(()=>g.snapshot(),/quiet/);
  assert(!g.cardBusVerified&&!g.activePetSafetyVerified&&!g.replacementAllowed&&!g.unlocks);
  const oversized=new Uint8Array(0x40001);Object.defineProperty(oversized,'length',{value:1});assert.throws(()=>g.restore(oversized),/fresh generated/);assert.equal(g.probe().nativeCycles,0n);
  assert.throws(()=>g.restore(Uint8Array.of(0)),/guest discarded/);
  assert.throws(()=>g.probe(),/disposed/);
 }finally{g.free();}
});
test('separate developer-only generated probe source, altered binary or no consent cannot load',async()=>{
 const changed=binary.slice();changed[changed.length-1]^=1;
 await assert.rejects(openSmartGeneratedCard({binary:changed,syntheticConsent:true}),/pinned/);
 await assert.rejects(openSmartGeneratedCard({binary,syntheticConsent:false}),/generated/);
});
