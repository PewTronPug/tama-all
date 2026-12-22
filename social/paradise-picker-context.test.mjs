import {test} from 'node:test';import assert from 'node:assert/strict';
import {createParadisePickerOffer,verifyParadisePickerOffer,parseParadisePickerNonce} from './paradise-picker-context.mjs';
const ids=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','33333333-3333-4333-8333-333333333333'];
function fake(){
 let mono=0,wall=0,next=0;const pending=[],channels=new Map(),timers=new Map(),sent=[];
 const deps={random:()=>ids[next++]??ids[2],mono:()=>mono,wall:()=>wall,schedule(fn){const id=Symbol();timers.set(id,fn);return id;},unschedule:id=>timers.delete(id),
  channel(name){const list=channels.get(name)??new Set();channels.set(name,list);const c={onmessage:null,postMessage(data){sent.push(structuredClone(data));for(const peer of list)if(peer!==c)pending.push(()=>peer.onmessage?.({data:structuredClone(data)}));},close(){list.delete(c);}};list.add(c);return c;}};
 return {deps,sent,pump(){while(pending.length)pending.shift()();},rewind(){wall=-1;},advance(ms){wall+=ms;mono+=ms;},expire(){mono=8001;wall=8001;for(const fn of [...timers.values()])fn();},counts:()=>[...channels.values()].reduce((n,s)=>n+s.size,0)+timers.size};
}
test('exact nonce, one verified response, no reuse, no slot data',async()=>{
 const f=fake(),offer=createParadisePickerOffer({owns:()=>true,deps:f.deps});assert.equal(parseParadisePickerNonce('#paradise-ready='+offer.nonce),ids[0]);assert.equal(parseParadisePickerNonce('#card='+offer.nonce),null);
 const p=verifyParadisePickerOffer(offer.nonce,{owns:()=>true,deps:f.deps});f.pump();assert.equal(await p,true);assert.equal(f.counts(),0);
 const again=verifyParadisePickerOffer(offer.nonce,{owns:()=>true,deps:f.deps});f.pump();f.expire();assert.equal(await again,false);assert.equal(f.counts(),0);
});
test('actual root ownership revoked before challenge; malformed and unrelated tokens not accepted',async()=>{
 const f=fake();let owns=true;const offer=createParadisePickerOffer({owns:()=>owns,deps:f.deps});const p=verifyParadisePickerOffer(offer.nonce,{owns:()=>true,deps:f.deps});owns=false;f.pump();f.expire();assert.equal(await p,false);
 assert.equal(f.counts(),0);assert.equal(await verifyParadisePickerOffer('not-a-nonce',{owns:()=>true,deps:f.deps}),false);
 assert.equal(createParadisePickerOffer({owns:()=>false,deps:f.deps}),null);
});
test('clock rewind / timeout / child abort closes both or cannot produce confirmation',async()=>{
 const f=fake(),offer=createParadisePickerOffer({owns:()=>true,deps:f.deps});
 const p=verifyParadisePickerOffer(offer.nonce,{owns:()=>true,deps:f.deps});f.rewind();f.pump();f.expire();assert.equal(await p,false);assert.equal(f.counts(),0);
 const g=fake(),another=createParadisePickerOffer({owns:()=>true,deps:g.deps}),controller=new AbortController();
 const q=verifyParadisePickerOffer(another.nonce,{owns:()=>true,deps:g.deps,signal:controller.signal});controller.abort();g.pump();assert.equal(await q,false);another.close();assert.equal(g.counts(),0);
});
test('one accepted advisory only after readiness, valid planet, no profile or guest data',async()=>{
 const f=fake(),seen=[];let publish;
 const offer=createParadisePickerOffer({owns:()=>true,onReceipt:e=>seen.push(e),deps:f.deps});
 const p=verifyParadisePickerOffer(offer.nonce,{owns:()=>true,onConfirmed:fn=>publish=fn,deps:f.deps});f.pump();assert.equal(await p,true);
 assert.equal(publish('Other'),false);assert.equal(publish('Land'),true);assert.equal(publish('Sky'),false);f.pump();
 assert.deepEqual(seen,['Land']);assert.equal(f.counts(),0);
 assert.deepEqual(f.sent,[{v:1,kind:'probe',challenge:ids[1]},{v:1,kind:'ready',challenge:ids[1]},{v:1,kind:'accepted-invite',challenge:ids[1],edition:'Land'}]);
});
test('accepted advisory cannot enter a revoked/replaced root',async()=>{
 const f=fake(),seen=[];let publish,owns=true;
 const offer=createParadisePickerOffer({owns:()=>owns,onReceipt:e=>seen.push(e),deps:f.deps});
 const p=verifyParadisePickerOffer(offer.nonce,{owns:()=>true,onConfirmed:fn=>publish=fn,deps:f.deps});f.pump();assert.equal(await p,true);
 owns=false;assert.equal(publish('Land'),true);f.pump();assert.deepEqual(seen,[]);assert.equal(f.counts(),0);
});

test('wrong challenge, extra fields and late advisory cannot enter the launcher',async()=>{
 const f=fake(),seen=[];let publish;
 const offer=createParadisePickerOffer({owns:()=>true,onReceipt:e=>seen.push(e),deps:f.deps});
 const p=verifyParadisePickerOffer(offer.nonce,{owns:()=>true,onConfirmed:fn=>publish=fn,deps:f.deps});f.pump();assert.equal(await p,true);
 const attacker=f.deps.channel('tama-paradise-picker-v1:'+offer.nonce);
 attacker.postMessage({v:1,kind:'accepted-invite',challenge:ids[2],edition:'Land'});
 attacker.postMessage({v:1,kind:'accepted-invite',challenge:ids[1],edition:'Land',slot:'private-slot'});
 attacker.close();f.pump();assert.deepEqual(seen,[]);
 f.advance(120001);assert.equal(publish('Land'),false);
 const late=f.deps.channel('tama-paradise-picker-v1:'+offer.nonce);
 late.postMessage({v:1,kind:'accepted-invite',challenge:ids[1],edition:'Land'});late.close();f.pump();assert.deepEqual(seen,[]);assert.equal(f.counts(),0);
});
test('explicit paused picker is a separate advisory mode, revoked owner cannot receive its later acceptance',async()=>{
 const f=fake(),seen=[];let publish,mode,owns=true;
 const offer=createParadisePickerOffer({owns:()=>owns,mode:'paused',onReceipt:e=>seen.push(e),deps:f.deps});
 const p=verifyParadisePickerOffer(offer.nonce,{owns:()=>true,deps:f.deps,onConfirmed:(fn,m)=>{publish=fn;mode=m;}});f.pump();assert.equal(await p,true);
 assert.equal(mode,'paused');assert.deepEqual(f.sent[1],{v:1,kind:'paused-ready',challenge:ids[1]});
 owns=false;assert.equal(publish('Neon Planets'),true);f.pump();assert.deepEqual(seen,[]);assert.equal(f.counts(),0);
 assert.equal(createParadisePickerOffer({owns:()=>true,mode:'native-linked',deps:f.deps}),null);
});
