import {test} from 'node:test';import assert from 'node:assert/strict';import {preparePixDeparture} from '../tests/pix/pix-navigation.mjs';
test('Pix route waits for acknowledged save before disposing and does not save protected preview',async()=>{
 const events=[];let release;
 const p=preparePixDeparture({session:{},protectedCheckpoint:false,current:()=>true,
  pause:()=>events.push('pause'),save:()=>new Promise(y=>{events.push('save');release=y;}),dispose:()=>events.push('dispose')});
 assert.deepEqual(events,['pause','save']);release(true);assert.equal(await p,true);assert.deepEqual(events,['pause','save','dispose']);
 events.length=0;
 assert.equal(await preparePixDeparture({session:{},protectedCheckpoint:true,current:()=>true,
  pause:()=>events.push('pause'),save:()=>{throw Error('protected preview cannot save');},dispose:()=>events.push('dispose')}),true);
 assert.deepEqual(events,['dispose']);
});
test('failed or switched save cannot dispose an active Pix session',async()=>{
 for(const stale of [false,true]){
  let current=true,disposed=false;
  const ok=await preparePixDeparture({session:{},protectedCheckpoint:false,current:()=>current,pause:()=>{},
   save:async()=>{if(stale){current=false;return true;}return false;},dispose:()=>{disposed=true;}});
  assert.equal(ok,false);assert.equal(disposed,false);
 }
});

test('Kids Pix departure accepts only the documented durable revision receipt, never arbitrary truthy values',async()=>{
 const receipt={revision:'12345678-1234-4123-8123-123456789abc'};
 for(const [kidMode,result,expected] of [[true,receipt,true],[false,receipt,false],[true,{revision:'bad'},false],[true,{},false],[true,true,true]]){
  let disposed=false;
  const ok=await preparePixDeparture({session:{},protectedCheckpoint:false,kidMode,current:()=>true,pause:()=>{},save:async()=>result,dispose:()=>{disposed=true;}});
  assert.equal(ok,expected);assert.equal(disposed,expected);
 }
});
