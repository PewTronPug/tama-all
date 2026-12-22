import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GeneratedNativeWireSession} from './session.mjs';
const room='11111111-1111-4111-8111-111111111111';
const core=()=>{let attaches=0,cycles=0;return {wire_clear(){attaches++;return true;},tick(n){cycles+=n;},wire_take(){return new Uint8Array([7]);},wire_rx(){return true;},counts(){return [attaches,cycles];}};};
const pair=(model='ps',room2=room)=>{const cores=[core(),core()],queues=[[],[]],make=(i,model,role,id)=>new GeneratedNativeWireSession({core:cores[i],send:frame=>queues[1-i].push(frame),model,role,room:id});return {cores,queues,a:make(0,'ps','offer',room),b:make(1,model,'answer',room2)};};
function deliver(session,queue){const next=queue.shift();assert(next);return session.receive(next.buffer);}
test('no native attach/tick until exact peer hello and both ready; malformed replay closes',()=>{
 const {cores,queues,a,b}=pair();assert(!a.pulse());assert(a.start());assert(b.start());deliver(a,queues[0]);deliver(b,queues[1]);assert.equal(a.phase,'reviewed');
 assert(a.ready());deliver(b,queues[1]);assert(!a.pulse());assert(!b.pulse());assert.deepEqual(cores.map(x=>x.counts()),[[0,0],[0,0]]);
 assert(b.ready());deliver(a,queues[0]);assert.deepEqual(cores.map(x=>x.counts()),[[1,0],[1,0]]);
 assert(a.pulse());const replay=queues[1][0].slice();deliver(b,queues[1]);assert(!a.pulse());assert.deepEqual(cores.map(x=>x.counts()),[[1,1000],[1,0]]);assert(b.pulse());deliver(a,queues[0]);assert.equal(a.completed,1);assert.equal(b.completed,1);
 assert(!b.receive(replay.buffer));assert(b.closed);assert(!b.pulse());assert.deepEqual(cores[1].counts(),[2,1000]);a.close();
});
test('wrong model, wrong room and malformed hello cannot attach any native endpoint',()=>{
 for(const [m,r] of [['idl',room],['ps','22222222-2222-4222-8222-222222222222']]){
  const {cores,queues,a,b}=pair(m,r);a.start();assert(!deliver(b,queues[1]));assert(b.closed);assert.deepEqual(cores.map(x=>x.counts()),[[0,0],[0,0]]);
 }
 const {cores,queues,a,b}=pair();a.start();const original=queues[1][0];original[4]=99;assert(!deliver(b,queues[1]));assert.deepEqual(cores.map(x=>x.counts()),[[0,0],[0,0]]);
});

test('only explicit generated Lab-offer/Paradise-answer directional pairing may differ',()=>{
 const c=core(),send=()=>{};
 for(const options of [{model:'mylab',peerModel:'paradise',role:'offer'},{model:'paradise',peerModel:'mylab',role:'offer',allowLabPair:true},{model:'ps',peerModel:'idl',role:'offer',allowLabPair:true}])assert.throws(()=>new GeneratedNativeWireSession({core:c,send,room,...options}));
 assert.doesNotThrow(()=>new GeneratedNativeWireSession({core:c,send,room,model:'mylab',peerModel:'paradise',role:'offer',allowLabPair:true}));
 assert.doesNotThrow(()=>new GeneratedNativeWireSession({core:c,send,room,model:'paradise',peerModel:'mylab',role:'answer',allowLabPair:true}));
 assert.deepEqual(c.counts(),[0,0]);
});
test('cancel during native attach discards locally constructed endpoint; cancel during tick sends nothing',()=>{
 let a,clears=0,takes=0,sends=0,mode='attach';
 const c={wire_clear(){clears++;if(mode==='attach'&&clears===1)a.close('cancel in attach');return true;},tick(){if(mode==='tick')a.close('cancel in tick');},wire_take(){takes++;return Uint8Array.of(1);},wire_rx(){return true;}};
 const fresh=()=>{const queues=[[],[]];a=new GeneratedNativeWireSession({core:c,model:'ps',role:'offer',room,send:b=>{sends++;queues[1].push(b);}});const b=new GeneratedNativeWireSession({core:core(),model:'ps',role:'answer',room,send:x=>queues[0].push(x)});a.start();b.start();deliver(a,queues[0]);deliver(b,queues[1]);a.ready();deliver(b,queues[1]);b.ready();deliver(a,queues[0]);return b;};
 let b=fresh();assert(a.closed);assert.equal(clears,2);assert(!a.pulse());b.close();
 mode='tick';clears=0;sends=0;b=fresh();const before=sends;assert(!a.pulse());assert(a.closed);assert.equal(takes,0);assert.equal(sends,before);assert.equal(clears,2);b.close();
});
test('nested pulse cannot advance twice; closing during native RX does not complete a slice',()=>{
 const queues=[[],[]];let a,ticks=0,rx=0;
 const c={wire_clear(){return true;},tick(){ticks++;assert(!a.pulse());},wire_take(){return Uint8Array.of(1);},wire_rx(){rx++;a.close('cancel in RX');return true;}};
 a=new GeneratedNativeWireSession({core:c,model:'ps',role:'offer',room,send:x=>queues[1].push(x)});const b=new GeneratedNativeWireSession({core:core(),model:'ps',role:'answer',room,send:x=>queues[0].push(x)});
 a.start();b.start();deliver(a,queues[0]);deliver(b,queues[1]);a.ready();deliver(b,queues[1]);b.ready();deliver(a,queues[0]);
 assert(a.pulse());deliver(b,queues[1]);assert(b.pulse());assert(!deliver(a,queues[0]));assert(a.closed);assert.equal(ticks,1);assert.equal(rx,1);assert.equal(a.completed,0);b.close();
});
test('dual native tick or RX failure and failed cleanup terminalize outer session once',()=>{
 for(const mode of ['tick','rx']){
  const queues=[[],[]];let clears=0,disposed=0;
  const c={wire_clear(){if(++clears>1)throw Error('generated detach failed');return true;},tick(){if(mode==='tick')throw Error('generated tick failed');},wire_take(){return Uint8Array.of(1);},wire_rx(){throw Error('generated RX failed');}};
  const a=new GeneratedNativeWireSession({core:c,model:'ps',role:'offer',room,send:x=>queues[1].push(x),onClose(){disposed++;}}),b=new GeneratedNativeWireSession({core:core(),model:'ps',role:'answer',room,send:x=>queues[0].push(x)});
  a.start();b.start();deliver(a,queues[0]);deliver(b,queues[1]);a.ready();deliver(b,queues[1]);b.ready();deliver(a,queues[0]);
  if(mode==='tick'){assert(!a.pulse());assert.equal(queues[1].length,0);}
  else{assert(a.pulse());deliver(b,queues[1]);assert(b.pulse());assert(!deliver(a,queues[0]));}
  assert(a.closed);assert.equal(a.phase,'closed');assert.equal(a.completed,0);assert.equal(disposed,1);assert.equal(clears,2);assert(!a.pulse());a.close();assert.equal(disposed,1);b.close();
 }
});
test('generated Paradise 50us packet profile binds version 2 and rejects normal quantum before attach',()=>{
 const queues=[[],[]],aCore=Object.assign(core(),{stamp:'SYNTHETIC TEST ONLY'}),bCore=Object.assign(core(),{stamp:'SYNTHETIC TEST ONLY'}),make=(c,i,profile)=>new GeneratedNativeWireSession({core:c,send:x=>queues[1-i].push(x),model:'paradise',role:i?'answer':'offer',room,profile});
 let a=make(aCore,0,'paradise-packet-50us'),b=make(bCore,1,'default-1000us');
 a.start();assert.equal(queues[1][0][4],2);assert(!deliver(b,queues[1]));assert(b.closed);assert.deepEqual(aCore.counts(),[0,0]);assert.deepEqual(bCore.counts(),[0,0]);a.close();
 const x=Object.assign(core(),{stamp:'SYNTHETIC TEST ONLY'}),y=Object.assign(core(),{stamp:'SYNTHETIC TEST ONLY'});a=make(x,0,'paradise-packet-50us');b=make(y,1,'paradise-packet-50us');
 a.start();b.start();deliver(a,queues[0]);deliver(b,queues[1]);a.ready();deliver(b,queues[1]);b.ready();deliver(a,queues[0]);assert(a.pulse());deliver(b,queues[1]);assert(!a.pulse());assert(b.pulse());deliver(a,queues[0]);assert.deepEqual(x.counts(),[1,50]);assert.deepEqual(y.counts(),[1,50]);a.close();b.close();
 assert.throws(()=>make(core(),0,'paradise-packet-50us'),/timing profile/);
});
test('generated Color 20us profile is same-model signed version 3 and single-use attach/detach',()=>{
 const makeCore=(model)=>{let attached=0,detached=0,ticks=0;return {stamp:'SYNTHETIC TEST ONLY',model,attach(){attached++;return true;},detach(){detached++;return true;},tick(n){ticks+=n;},take(){return Uint8Array.of(1);},offer(){return true;},counts(){return [attached,detached,ticks]}};};
 const queues=[[],[]],make=(c,i,profile='color-ir-packet-20us')=>new GeneratedNativeWireSession({core:c,send:x=>queues[1-i].push(x),model:c.model,role:i?'answer':'offer',room,profile});
 for(const model of ['ps','idl']){
  const x=makeCore(model),y=makeCore(model),a=make(x,0),b=make(y,1);
  a.start();b.start();assert.equal(queues[1][0][4],3);deliver(a,queues[0]);deliver(b,queues[1]);a.ready();deliver(b,queues[1]);assert(!a.pulse());assert.deepEqual(x.counts(),[0,0,0]);b.ready();deliver(a,queues[0]);assert(a.pulse());deliver(b,queues[1]);assert(!a.pulse());assert(b.pulse());deliver(a,queues[0]);a.close();b.close();assert.deepEqual(x.counts(),[1,1,20]);assert.deepEqual(y.counts(),[1,1,20]);
 }
 const x=makeCore('ps'),y=makeCore('idl'),a=make(x,0),b=make(y,1);a.start();assert(!deliver(b,queues[1]));assert.deepEqual(y.counts(),[0,0,0]);a.close();
 assert.throws(()=>new GeneratedNativeWireSession({core:makeCore('ps'),model:'idl',send(){},role:'offer',room,profile:'color-ir-packet-20us'}),/timing profile/);
});
test('initialized Color v4 binds separate profile; both explicit start votes precede native button and pulse',()=>{
 const makeCore=()=>{let attach=0,detach=0,start=0,ticks=0;return {stamp:'SYNTHETIC TEST ONLY',model:'idl',attach(){attach++;return true;},detach(){detach++;return true;},start(){start++;},tick(n){assert.equal(start,1);ticks+=n;},take(){return Uint8Array.of(7);},offer(){return true;},counts(){return [attach,detach,start,ticks];}};};
 const queues=[[],[]],make=(c,i,profile='color-ir-initialized-20us')=>new GeneratedNativeWireSession({core:c,send:x=>queues[1-i].push(x),model:'idl',role:i?'answer':'offer',room,profile});
 const x=makeCore(),y=makeCore(),a=make(x,0),b=make(y,1);
 assert(!a.startNative());a.start();b.start();assert.equal(queues[1][0][4],4);deliver(a,queues[0]);deliver(b,queues[1]);a.ready();deliver(b,queues[1]);assert(!a.startNative());b.ready();deliver(a,queues[0]);
 assert(!a.pulse());assert(!b.pulse());assert(a.startNative());deliver(b,queues[1]);assert(!a.pulse());assert(!b.pulse());assert.deepEqual(x.counts(),[1,0,0,0]);assert.deepEqual(y.counts(),[1,0,0,0]);
 assert(b.startNative());deliver(a,queues[0]);assert.equal(a.phase,'both-started');assert.equal(b.phase,'both-started');assert.deepEqual(x.counts(),[1,0,1,0]);assert.deepEqual(y.counts(),[1,0,1,0]);
 assert(a.pulse());deliver(b,queues[1]);assert(!a.pulse());assert(b.pulse());deliver(a,queues[0]);a.close();b.close();assert.deepEqual(x.counts(),[1,1,1,20]);assert.deepEqual(y.counts(),[1,1,1,20]);
 const u=makeCore(),v=makeCore(),c=make(u,0),d=make(v,1,'color-ir-packet-20us');c.start();assert(!deliver(d,queues[1]));assert.deepEqual(v.counts(),[0,0,0,0]);c.close();
});
test('original iD signed v5 binds 4MiB native 512 CPU cycle rounds after two start votes',()=>{
 const makeCore=()=>{let attach=0,detach=0,start=0,ticks=0;return {stamp:'SYNTHETIC TEST ONLY',model:'id',profile:'original-id-4MiB',attach(){attach++;return true;},detach(){detach++;return true;},start(){start++;},tick(n){assert.equal(start,1);ticks+=n;},take(){return Uint8Array.of(9);},offer(){return true;},counts(){return [attach,detach,start,ticks];}};};
 const queues=[[],[]],make=(c,i,profile='original-id-packet-512cycles')=>new GeneratedNativeWireSession({core:c,send:x=>queues[1-i].push(x),model:'id',role:i?'answer':'offer',room,profile});
 const x=makeCore(),y=makeCore(),a=make(x,0),b=make(y,1);a.start();b.start();assert.equal(queues[1][0][4],5);deliver(a,queues[0]);deliver(b,queues[1]);a.ready();deliver(b,queues[1]);assert(!a.startNative());b.ready();deliver(a,queues[0]);a.startNative();deliver(b,queues[1]);assert(!a.pulse());assert(!b.pulse());assert.deepEqual(x.counts(),[1,0,0,0]);b.startNative();deliver(a,queues[0]);assert(a.pulse());deliver(b,queues[1]);assert(!a.pulse());assert(b.pulse());deliver(a,queues[0]);a.close();b.close();assert.deepEqual(x.counts(),[1,1,1,512]);assert.deepEqual(y.counts(),[1,1,1,512]);
 const u=makeCore(),v=makeCore(),c=make(u,0),d=make(v,1,'default-1000us');c.start();assert(!deliver(d,queues[1]));assert.deepEqual(v.counts(),[0,0,0,0]);c.close();assert.throws(()=>make({...makeCore(),profile:'idL'},0),/timing profile/);
});
test('Paradise GPIO v9 requires local native readiness before review and both independent start votes',()=>{
 const makeCore=()=>{let ready=false,attach=0,detach=0,start=0,ticks=0;return {stamp:'SYNTHETIC TEST ONLY',model:'paradise',profile:'paradise-gpio-ready-v1',ready(){return ready;},mark(){ready=true;},attach(){assert(ready);attach++;return true;},detach(){detach++;return true;},start(){assert(ready);start++;},tick(n){assert.equal(start,1);ticks+=n;},take(){return Uint8Array.of(9);},offer(){return true;},counts(){return [attach,detach,start,ticks];}};};
 const qs=[[],[]],make=(c,i,profile='paradise-gpio-ready-50us')=>new GeneratedNativeWireSession({core:c,send:x=>qs[1-i].push(x),model:'paradise',role:i?'answer':'offer',room,profile});
 const x=makeCore(),y=makeCore(),a=make(x,0),b=make(y,1);a.start();b.start();assert.equal(qs[1][0][4],9);deliver(a,qs[0]);deliver(b,qs[1]);assert(!a.ready());assert(!b.ready());x.mark();assert(a.ready());deliver(b,qs[1]);assert(!b.ready());assert(!a.startNative());assert(!a.pulse());assert.deepEqual(x.counts(),[0,0,0,0]);y.mark();assert(b.ready());deliver(a,qs[0]);assert(a.startNative());deliver(b,qs[1]);assert(!a.pulse());assert(!b.pulse());assert.deepEqual(x.counts(),[1,0,0,0]);assert.deepEqual(y.counts(),[1,0,0,0]);assert(b.startNative());deliver(a,qs[0]);assert(a.pulse());deliver(b,qs[1]);assert(!a.pulse());assert(b.pulse());deliver(a,qs[0]);a.close();b.close();assert.deepEqual(x.counts(),[1,1,1,50]);assert.deepEqual(y.counts(),[1,1,1,50]);
 const z=makeCore(),q=makeCore(),c=make(z,0),d=make(q,1,'paradise-packet-50us');c.start();assert(!deliver(d,qs[1]));assert.deepEqual(q.counts(),[0,0,0,0]);c.close();assert.throws(()=>make({...makeCore(),profile:'other'},0),/timing profile/);
});
test('v9 lost readiness at attach, vote and receipt refuses native start; reentrant check cancellation sends no readiness',()=>{
 const makeCore=()=>{let alive=true,attach=0,detach=0,start=0,fn=null;return {stamp:'SYNTHETIC TEST ONLY',model:'paradise',profile:'paradise-gpio-ready-v1',ready(){fn?.();return alive;},lose(){alive=false;},hook(f){fn=f;},attach(){attach++;return true;},detach(){detach++;return true;},start(){start++;},tick(){assert.fail('lost readiness tick');},take(){return new Uint8Array();},offer(){return true;},counts(){return [attach,detach,start];}}};
 function make(){const qs=[[],[]],x=makeCore(),y=makeCore(),mk=(c,i)=>new GeneratedNativeWireSession({core:c,model:'paradise',profile:'paradise-gpio-ready-50us',role:i?'answer':'offer',room,send:f=>qs[1-i].push(f)}),a=mk(x,0),b=mk(y,1);a.start();b.start();deliver(a,qs[0]);deliver(b,qs[1]);return {qs,x,y,a,b};}
 for(const fault of ['attach','vote','receive','reentrant']){
  const {qs,x,y,a,b}=make();
  if(fault==='reentrant'){x.hook(()=>{assert(!a.ready());a.close('reentrant check cancel');});assert(!a.ready());assert.equal(qs[1].length,0);assert(a.closed);b.close();continue;}
  assert(a.ready());deliver(b,qs[1]);if(fault==='attach')x.lose();assert(b.ready());deliver(a,qs[0]);
  if(fault==='attach'){assert(a.closed);assert.deepEqual(x.counts(),[0,0,0]);}
  if(fault==='vote'){x.lose();assert(!a.startNative());assert(a.closed);assert.equal(qs[1].length,0);}
  if(fault==='receive'){assert(a.startNative());deliver(b,qs[1]);x.lose();assert(b.startNative());assert(!deliver(a,qs[0]));assert(a.closed);}
  assert(!a.pulse());assert.equal(x.counts()[2],0);if(fault!=='attach')assert.equal(x.counts()[1],1);b.close();
 }
});
test('v10 binds separate Color NOR generated sender/receiver roles and model, with reviewed 20us native start',()=>{
 const mk=(model,role)=>{let state=0,attach=0,start=0,ticks=0;return {stamp:'SYNTHETIC TEST ONLY',model,role,profile:'color-ir-nor-generated-v1',ready(){return state===0;},attach(){attach++;return true;},detach(){state=2;return true;},start(){start++;state=1;},tick(n){assert.equal(state,1);ticks+=n;},take(){return role==='offer'?Uint8Array.of(1):new Uint8Array();},offer(){return role==='answer';},counts(){return [attach,start,ticks]}};};
 for(const model of ['ps','idl']){
  const qs=[[],[]],x=mk(model,'offer'),y=mk(model,'answer'),make=(c,i)=>new GeneratedNativeWireSession({core:c,model,role:i?'answer':'offer',profile:'color-ir-nor-20us',room,send:f=>qs[1-i].push(f)}),a=make(x,0),b=make(y,1);
  assert.throws(()=>make(mk(model,'answer'),0),/timing profile/);assert.throws(()=>make(mk(model==='ps'?'idl':'ps','offer'),0),/timing profile/);
  a.start();b.start();assert.equal(qs[1][0][4],10);deliver(a,qs[0]);deliver(b,qs[1]);a.ready();deliver(b,qs[1]);assert(!a.pulse());b.ready();deliver(a,qs[0]);a.startNative();deliver(b,qs[1]);assert(!a.pulse());assert(!b.pulse());assert.deepEqual(x.counts(),[1,0,0]);assert.deepEqual(y.counts(),[1,0,0]);
  b.startNative();deliver(a,qs[0]);assert(a.pulse());deliver(b,qs[1]);assert(b.pulse());deliver(a,qs[0]);assert.deepEqual(x.counts(),[1,1,20]);assert.deepEqual(y.counts(),[1,1,20]);a.close();b.close();
 }
});
