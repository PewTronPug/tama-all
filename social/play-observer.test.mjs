import {test} from 'node:test';import assert from 'node:assert/strict';import {createPlayObserver,topPlayed} from './play-observer.mjs';
test('active samples count only bounded same-session monotonic intervals; cumulative retry is idempotent',async()=>{
 let t=0,wall=100,writes=new Map();let reject=true;
 const o=createPlayObserver({clock:()=>t,wall:()=>wall,persist:async r=>{if(reject)throw Error('temporary');writes.set(r.session,Math.max(writes.get(r.session)||0,r.ms));},captureAllowed:()=>false,interval:1_000_000});
 const session={},arg={session,model:'pix',slot:'a',edition:'E',slotLabel:'Local A',active:true};
 o.step(arg);t=500;wall=600;o.step(arg);t=100000;o.step({...arg,active:false});t=100500;o.step(arg);t=100750;o.step(arg);
 await o.flush();assert.equal(writes.size,0);reject=false;await o.flush();assert.deepEqual([...writes.values()],[750]);await o.flush();assert.deepEqual([...writes.values()],[750]);
 const newSession={};t+=500;o.step({...arg,session:newSession});t+=500;o.step({...arg,session:newSession});await o.flush();assert.deepEqual([...writes.values()].sort(),[500,750]);
});
test('top3 groups by model and edition, hides raw slot ID in displayed breakdown',()=>{
 const r=(model,ms,slot,edition='v')=>({model,ms,slot,edition,slotLabel:'Local',lastPlayed:1});
 const out=topPlayed([r('pix',1000,'a'),r('pix',2000,'b'),r('smart',9000,'a'),r('p1',5000,'a'),r('p2',2000,'a')]);
 assert.deepEqual(out.map(x=>[x.model,x.ms]),[['smart',9000],['p1',5000],['pix',3000]]);
 assert.equal(out[2].slots[0].label,'Local');assert.equal('slot' in out[2].slots[0],false);
});
test('observed permission revocation drops uncommitted playtime and starts a fresh session',async()=>{
 let t=0,permitted=true;const writes=[];const o=createPlayObserver({clock:()=>t,wall:()=>100+t,permitted:()=>permitted,captureAllowed:()=>false,interval:1e9,persist:async(r,owns)=>{assert(owns());writes.push(r);}});
 const arg={session:{},model:'pix',slot:'a',edition:'E',slotLabel:'Local A',active:true};
 o.step(arg);t=500;o.step(arg);permitted=false;t=550;o.step(arg);permitted=true;t=600;o.step(arg);t=650;o.step(arg);await o.flush();assert.deepEqual(writes.map(r=>r.ms),[50]);
});
test('held write cannot regain consent after permission is revoked and reallowed',async()=>{
 let t=0,permitted=true,release,started;const gate=new Promise(r=>release=r),ready=new Promise(r=>started=r),saved=[];let first=true;
 const o=createPlayObserver({clock:()=>t,wall:()=>100+t,permitted:()=>permitted,captureAllowed:()=>false,interval:1e9,persist:async(r,owns)=>{if(first){first=false;started();await gate;}if(!owns())throw Error('Revoked');saved.push(r);}});
 const a={session:{},model:'smart',slot:'s',edition:'E',active:true};o.step(a);t=500;o.step(a);const old=o.flush();await ready;permitted=false;t=550;o.step(a);permitted=true;t=600;o.step(a);t=650;o.step(a);release();await old;await o.flush();assert.deepEqual(saved.map(x=>x.ms),[50]);
});
test('capture consent off/on cannot authorize an already-started snapshot',async()=>{
 const storage=new Map();const old=globalThis.localStorage;Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}});
 try{const {setAutoCapture}=await import('./play-observer.mjs');setAutoCapture(true);let t=0,release,started,committed=0;const gate=new Promise(r=>release=r),ready=new Promise(r=>started=r);const o=createPlayObserver({clock:()=>t,interval:1e9,capture:async(_canvas,_record,owns)=>{started();await gate;if(owns())committed++;}});const a={session:{},model:'pix',slot:'a',edition:'E',active:true,canvas:{} };o.step(a);t=10000;o.step(a);await ready;setAutoCapture(false);setAutoCapture(true);release();await gate;await Promise.resolve();assert.equal(committed,0);}finally{if(old===undefined)delete globalThis.localStorage;else Object.defineProperty(globalThis,'localStorage',{configurable:true,value:old});}
});
