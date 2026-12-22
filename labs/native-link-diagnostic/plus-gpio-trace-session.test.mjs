import {test} from 'node:test';import assert from 'node:assert/strict';import {GeneratedPlusGpioTraceSession as Session} from './plus-gpio-trace-session.mjs';
const room='11111111-1111-4111-8111-111111111111';
function setup(ttlMs=10000){
 const q=[[],[]];let ticks=0,now='idle',groups=0;
 const core={stamp:'SYNTHETIC TEST ONLY',model:'pluscolor',profile:'plus-color-synthetic-gpio-width-v1',firmwareSha256:'44f9aaaf5ea737f416e12f6ee70a30de654b5615ec87a1d97b4f2383670e5e8c',traceSha256:'48476aec76def2c7cd60cdcef89efb1accc9d8550173271ca20b335940a278ee',start(){},scheduleGroup(g,b){assert.equal(g,groups++);assert.deepEqual([...b],g?[0x81,0x6e]:[0xa5,0x3c]);now='pending';return true;},tick(n){assert.equal(n,20);ticks++;now='idle';},state(){return now;},observed(){return 32;},abort(){now='discard-required';return true;}};
 const a=new Session({role:'host-synthetic',room,ttlMs,send:b=>q[1].push(b)}),b=new Session({role:'native-receiver',room,core,ttlMs,send:b=>q[0].push(b)});
 const deliver=(s,i)=>s.receive(q[i].shift().buffer);
 return {a,b,q,core,deliver,counts:()=>[ticks,groups]};
}
function ready(t){const {a,b,deliver}=t;a.start();b.start();deliver(a,0);deliver(b,1);a.ready();deliver(b,1);assert(!a.sendNext());assert(!b.tickReceiver());b.ready();deliver(a,0);}
test('host-only bounded waveform groups wait for both ready and native edge observation',()=>{
 const t=setup(),{a,b,q,deliver}=t;
 try{assert(!a.sendNext());assert(!b.tickReceiver());ready(t);assert(a.sendNext());assert(!a.sendNext());assert.deepEqual(t.counts(),[0,0]);deliver(b,1);assert.deepEqual(t.counts(),[0,1]);assert(b.tickReceiver());assert(!b.tickReceiver());assert(!a.sendNext());deliver(a,0);assert(a.sendNext());deliver(b,1);assert(b.tickReceiver());deliver(a,0);assert.equal(a.phase,'observed-only');assert.equal(b.phase,'observed-only');assert.equal(a.completed,2);assert(!a.sendNext());assert.deepEqual(t.counts(),[2,2]);}finally{a.close();b.close();}
});
test('wrong model, wrong group and truncated frame refuse before native schedule',()=>{
 for(const kind of ['model','group','partial']){
  const t=setup(),{a,b,q,deliver}=t;try{ready(t);a.sendNext();let f=q[1].shift();if(kind==='model')f[6]=6;else if(kind==='group')f[24]=1;else f=f.slice(0,-1);assert(!b.receive(f.buffer));assert(b.closed);assert.deepEqual(t.counts(),[0,0]);}finally{a.close();b.close();}
 }
});
test('explicit cancel with pending waveform quarantines receiver before tick',()=>{
 const t=setup(),{a,b,core,deliver}=t;try{ready(t);a.sendNext();deliver(b,1);b.close('user canceled');assert.equal(core.state(),'discard-required');assert(!b.tickReceiver());assert.deepEqual(t.counts(),[0,1]);}finally{a.close();b.close();}
});
test('host role cannot masquerade as native transmitter, wrong receiver profile refused',()=>{
 const t=setup();try{assert.throws(()=>new Session({role:'host-synthetic',room,core:t.core,send(){}}));assert.throws(()=>new Session({role:'native-receiver',room,core:{...t.core,model:'id'},send(){}}));}finally{t.a.close();t.b.close();}
});

test('elapsed waveform lease quarantines before further tick or observation',async()=>{
 const t=setup(250),{a,b,core,deliver}=t;try{ready(t);a.sendNext();deliver(b,1);await new Promise(r=>setTimeout(r,300));assert(a.closed);assert(b.closed);assert.equal(core.state(),'discard-required');assert(!b.tickReceiver());assert.deepEqual(t.counts(),[0,1]);}finally{a.close();b.close();}
});
