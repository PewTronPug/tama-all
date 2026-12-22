import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {proveGeneratedSmartCpuCard as prove} from './smart-generated-cpu-card.mjs';
const binary=await readFile(new URL('./smart-stock-card-readonly.wasm',import.meta.url));
for(const [geometry,cap] of [[0x20000,17],[0x100000,20],[0x200000,21]]){
 test('actual Smart u’nSP CPU SPI read-only card geometry '+geometry+' and exact native rollback',async()=>{
  const r=await prove({binary,geometry});
  A.equal(r.geometry,geometry);A.equal(r.reads,16);A.deepEqual(r.decoded,[200,64,cap,0,167,204,241,22,59,96,133,170,127,164,201,238,19,56,93,130]);
  A.equal(r.baselineCycles,'12023');A.equal(r.terminalCycles,'36023');A(r.actualCpuCardRead&&r.norUnchanged&&r.exactFreshRestore&&r.rollbackExact&&r.displacedRetained&&r.noRemount&&!r.stockVerified&&!r.unlocks);
 });
}
for(const fault of ['cancel','write'])test('actual Smart native CPU '+fault+' fails read-only diagnostic and exact baseline restores',async()=>{
 const r=await prove({binary,fault});A(r.refused&&r.baselineRollbackExact&&!r.stockVerified&&!r.unlocks);
});
test('fixed generated Smart CPU card proof rejects caller firmware/card, wrong geometry and software',async()=>{
 await A.rejects(prove({binary,card:Uint8Array.of(1)}),/Only fixed/);
 await A.rejects(prove({binary,geometry:42}),/Invalid generated/);
 let reads=0;await A.rejects(prove({binary,get fault(){reads++;return 'none'}}),/plain values/);A.equal(reads,0);
 const bad=new Uint8Array(binary);bad[bad.length-1]^=1;await A.rejects(prove({binary:bad}),/fingerprint/);
});
