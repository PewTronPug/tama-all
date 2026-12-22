import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {runCheckpointSnapshotCases} from './checkpoint-snapshot-cases.mjs';
const {IDBFactory}=createRequire(import.meta.url)('fake-indexeddb');
test('validated checkpoint bytes remain immutable across asynchronous storage and shadow replay',async()=>{
 const idb=new IDBFactory(),r=await runCheckpointSnapshotCases(idb);
 assert.equal(r.stamp,'SYNTHETIC TEST ONLY');
 assert.equal(r.cases.length,11);
 assert.equal(r.unlocks,false);
 assert.deepEqual(await idb.databases(),[]);
});
