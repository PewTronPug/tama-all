import {test} from 'node:test';import assert from 'node:assert/strict';import {GeneratedPn512HostResponseSession as Session} from './pn512-host-response-session.mjs';
const room='11111111-1111-4111-8111-111111111111';
function setup(model='fouru',ttlMs=10000){
 const q=[[],[]],req=[[49,82,167,0],[130,68,254,101]],res=[[22,53,152,34,1,97,144,253,69,195,115,132],[209,140,242,14,87,154,104,123,192,23,105,47]];
 let ticks=0,awaiting=null,request=0,offered=0,started=0,aborted=0,finished=0;
 const core={stamp:'SYNTHETIC TEST ONLY',model,format:model==='fouru'?'4UQ1':'CCP1',profile:'generated-pn512-cpu-two-turn-v1',firmwareSha256:'6f131563396f7394fa84862234df0f926036e24dd847226326faa7cf2a1ac7a8',traceSha256:model==='fouru'?'73063f969a38ad645f348427367828e0198067553802508303450de264ebe748':'b38678d1440dbee564f8a5c4c0d45f424fda76224a656653e2d88a62e0678437',
 start(){started++;},tick(n){assert.equal(n,20);ticks++;if(offered===request&&request<2)awaiting={turn:++request,bytes:Uint8Array.from(req[request-1])};},
 take(){const x=awaiting;awaiting=null;return x;},offer(turn,b){assert.equal(turn,++offered);assert.deepEqual([...b],res[turn-1]);return true;},consumption(){return {completedTurns:offered,receiveBytes:14*offered};},state(){return aborted?'discard-required':'active';},finish(){finished++;return true;},abort(){aborted++;return true;}};
 const g=new Session({role:'native-guest',model,room,core,ttlMs,send:b=>q[1].push(b)}),h=new Session({role:'host-synthetic',model,room,ttlMs,send:b=>q[0].push(b)});
 const deliver=(s,i)=>s.receive(q[i].shift().buffer);
 return {g,h,q,core,deliver,counts:()=>({ticks,request,offered,started,aborted,finished})};
}
function ready(t){const {g,h,deliver}=t;g.start();h.start();deliver(g,0);deliver(h,1);g.ready();deliver(h,1);assert(!g.tickGuest());assert(!h.respond());h.ready();deliver(g,0);}
test('guest TX exact request and host explicit response freeze native ticks until signed response supplied',()=>{
 for(const model of ['fouru','fouruplus']){
  const t=setup(model),{g,h,deliver}=t;
  try{assert(!g.tickGuest());assert(!h.respond());ready(t);assert(g.tickGuest());deliver(h,1);assert(g.pending&&h.pending);assert(!g.tickGuest());assert.deepEqual(t.counts(),{ticks:1,request:1,offered:0,started:1,aborted:0,finished:0});assert(h.respond());deliver(g,0);
   assert(g.tickGuest());deliver(h,1);assert(!g.tickGuest());assert(h.respond());deliver(g,0);
   for(let i=0;i<5;i++)assert(g.tickGuest());deliver(h,1);assert.equal(g.phase,'transport-only');assert.equal(h.phase,'transport-only');assert(!g.tickGuest());assert(!h.respond());assert.equal(t.counts().finished,1);
  }finally{g.close();h.close();}
 }
});
test('wrong model, 4UQ1/CCP1 format, signed profile or native request content rejected',()=>{
 for(const fault of ['model','format','profile','request']){
  const t=setup(),{g,h,q,deliver}=t;try{
   if(fault==='request'){ready(t);g.tickGuest();const f=q[1].shift();f[26]^=1;assert(!h.receive(f.buffer));assert(!h.respond());assert.equal(t.counts().offered,0);}
   else{g.start();const f=q[1].shift();if(fault==='model')f[6]=5;else if(fault==='format')f[8]=2;else f[4]=6;assert(!h.receive(f.buffer));assert.equal(t.counts().started,0);}
  }finally{g.close();h.close();}
 }
});
test('ordered response turn and exact length enforced before native offer',()=>{
 for(const fault of ['order','partial']){
  const t=setup(),{g,h,q,deliver}=t;try{ready(t);g.tickGuest();deliver(h,1);h.respond();let f=q[0].shift();if(fault==='order')f[25]=2;else f=f.slice(0,-1);assert(!g.receive(f.buffer));assert(!g.tickGuest());assert.equal(t.counts().offered,0);assert.equal(t.counts().aborted,1);}finally{g.close();h.close();}
 }
});
test('elapsed native request lease aborts without a further native tick',async()=>{
 const t=setup('fouruplus',250),{g,h,deliver}=t;try{ready(t);g.tickGuest();deliver(h,1);await new Promise(r=>setTimeout(r,300));assert(g.closed&&h.closed&&!g.tickGuest());assert.deepEqual(t.counts(),{ticks:1,request:1,offered:0,started:1,aborted:1,finished:0});}finally{g.close();h.close();}
});
test('native executable family cannot masquerade as another model; host must not supply a guest',()=>{
 const t=setup('fouru');
 try{
  assert.throws(()=>new Session({role:'native-guest',model:'fouruplus',room,core:t.core,send(){}}),/separate generated PN512/);
  assert.throws(()=>new Session({role:'native-guest',model:'fouru',room,core:{...t.core,format:'CCP1'},send(){}}),/separate generated PN512/);
  assert.throws(()=>new Session({role:'native-guest',model:'fouru',room,core:{...t.core,traceSha256:'0'.repeat(64)},send(){}}),/separate generated PN512/);
  assert.throws(()=>new Session({role:'host-synthetic',model:'fouru',room,core:t.core,send(){}}),/host is not a native NFC peer/);
 }finally{t.g.close();t.h.close();}
});
