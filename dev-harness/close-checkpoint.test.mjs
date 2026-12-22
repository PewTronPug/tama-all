import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCloseCheckpoint} from '../close-checkpoint.mjs';
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
for(const first of [()=>false,()=>undefined,()=>Promise.reject(Error('generated')),()=>{throw Error('generated');}]){
 test('later lifecycle event retries a failed checkpoint without automatic retry',async()=>{
  const session={};let attempts=0;
  const close=createCloseCheckpoint({save:()=>++attempts===1?first():true});
  assert.equal(await close.hide(session),false);assert.equal(attempts,1);
  assert.equal(await close.pagehide(session),true);assert.equal(attempts,2);
 });
}
test('pending and acknowledged saves deduplicate within the same hidden epoch',async()=>{
 const session={},wait=deferred();let attempts=0;
 const receipt={revision:'11111111-1111-4111-8111-111111111111'};
 const close=createCloseCheckpoint({save:()=>{attempts++;return wait.promise;}});
 const one=close.hide(session);assert.equal(close.pagehide(session),one);
 wait.resolve(receipt);assert.equal(await one,receipt);
 assert.equal(close.pagehide(session),one);assert.equal(attempts,1);
 close.show();assert.notEqual(close.hide(session),one);assert.equal(attempts,2);
});
test('an old failure cannot evict a newer token, even for the same session',async()=>{
 const session={},old=deferred(),fresh=deferred();let attempts=0;
 const close=createCloseCheckpoint({save:()=>++attempts===1?old.promise:fresh.promise});
 const prior=close.hide(session);close.show();const current=close.hide(session);
 old.resolve(false);assert.equal(await prior,false);assert.equal(close.pagehide(session),current);
 fresh.resolve(true);assert.equal(await current,true);assert.equal(attempts,2);
});
