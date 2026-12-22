import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {runSyntheticDiagnostics,SYNTHETIC_STAMP} from './synthetic.mjs';
const {IDBFactory}=createRequire(import.meta.url)('fake-indexeddb');
test('generated Fairy/Magic diagnostics use isolated ephemeral names and restore byte-for-byte',async()=>{
 const indexedDBImpl=new IDBFactory();
 const receipts=await runSyntheticDiagnostics({indexedDBImpl});
 assert.equal(receipts.length,2);
 for(const r of receipts){
  assert(r.passed,JSON.stringify(r));assert.equal(r.stamp,SYNTHETIC_STAMP);assert.equal(r.unlocks,false);
  assert(r.checks.every(x=>x.stamp===SYNTHETIC_STAMP));
  assert.equal(r.checks.find(x=>x.check==='displaced backup and exact diff').remainingDiff,0);
 }
 assert.equal((await indexedDBImpl.databases()).length,0);
});
