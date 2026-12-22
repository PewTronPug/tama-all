import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nativeCandidateChoices,runNativeCandidate} from './native-candidate-runner.mjs';
test('exposes exact generated routes, no ambiguous or stock model aliases',()=>{
 assert.deepEqual(nativeCandidateChoices.map(i=>i.id),['ps','ps-pierce','idl','pluscolor','fouru','fouruplus','smart','tamago']);
 assert(Object.isFrozen(nativeCandidateChoices)&&nativeCandidateChoices.every(Object.isFrozen));
});
test('stock, unknown, extra bytes, inherited options rejected before any binary load',async()=>{
 const prior=globalThis.fetch;
 let calls=0;
 globalThis.fetch=()=>{calls++;throw Error('unexpected fetch');};
 try{
   for(const options of [{mode:'stock',model:'ps'},{mode:'stock',model:'ps-pierce'},{mode:'generated',model:'friends'},{mode:'generated',model:'Wonder Garden'},
    {mode:'generated',model:'tamago',firmware:Uint8Array.of(1)},
    {mode:'generated',model:'fouru',[Symbol('save')]:Uint8Array.of(1)},Object.create({mode:'generated',model:'smart'})]){
    await assert.rejects(runNativeCandidate(options),/known generated diagnostic/);
   }
   assert.equal(calls,0);
 }finally{globalThis.fetch=prior;}
});
