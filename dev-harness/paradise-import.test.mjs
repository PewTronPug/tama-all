import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {runParadiseImportCases} from './paradise-import-cases.mjs';
const {IDBFactory}=createRequire(import.meta.url)('fake-indexeddb');
test('Paradise native import storage retains displaced state, rejects stale and late owner changes',async()=>{
 const idb=new IDBFactory(),r=await runParadiseImportCases(idb);
 assert.equal(r.cases.length,6);assert.equal(r.unlocks,false);assert.deepEqual(await idb.databases(),[]);
});
