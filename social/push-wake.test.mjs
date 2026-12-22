import {test} from 'node:test';import assert from 'node:assert/strict';
import './push-wake.js';import {generateLocalProof} from './peer-proof.mjs';
const ids=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444'];
const key=await generateLocalProof(),other=await generateLocalProof(),wake=globalThis.TamaSocialWake;
const sign=()=>wake.sign({id:ids[0],room:ids[1],from:ids[2],to:ids[3],edition:'Land',privateKey:key.privateKey});
test('signed wake canonical envelope authenticates only exact reviewed friend and context',async()=>{
 const v=await sign();assert.deepEqual(await wake.verify(v,key.proof),v);
 for(const changed of [{edition:'Sky'},{room:ids[3]},{to:ids[1]},{id:ids[1]},{expires:v.expires-10}])await assert.rejects(wake.verify({...v,...changed},key.proof),/signature|wake/);
 await assert.rejects(wake.verify(v,other.proof),/signature/);
});
test('reject stale, overlong, future, unknown fields and invalid context',async()=>{
 const v=await sign();for(const changed of [{issuedAt:Date.now()+1000},{expires:Date.now()-1},{expires:v.issuedAt+61000},{edition:'Unknown'},{signature:'x'},{from:v.to},{guestVerified:true}])await assert.rejects(wake.verify({...v,...changed},key.proof));
 await assert.rejects(wake.verify(v,key.proof,v.expires));
});
