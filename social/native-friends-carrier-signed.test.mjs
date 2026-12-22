// Native generated fixture tests. In-memory protocol transport only;
// actual browser signed WebRTC is independently exercised by browser script.
import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFile,writeFile,copyFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {GeneratedFriendsCarrierSession as Session} from '../labs/native-link-diagnostic/friends-carrier-session.mjs';
const source=process.env.TAMA_D1_FIXTURES;
const room='11111111-1111-4111-8111-111111111111';
const fixture=async fn=>{
 const tmp=await mkdtemp(join(tmpdir(),'friends-native-signed-'));
 try{
  await copyFile(new URL('./native-friends-carrier-signed.mjs',import.meta.url),join(tmp,'native-friends-carrier-signed.mjs'));
  for(const [name,pin] of [['friends-bff-native-pb3.mjs','3a7bd7b1c745aa8e4136b1abec4e8b9a067987f80b60960cb5ca1167cedac200'],['friends-bff-envelope.mjs','9a2e708518be8f1afe4c0bbd676b05b8016eb1b0a47c4cc82593667d95a07a7e']]){
   const b=await readFile(join(source,name));A.equal(createHash('sha256').update(b).digest('hex'),pin);await writeFile(join(tmp,name),b);
  }
  const {openGeneratedFriendsCarrierPeer:open,verifyGeneratedFriendsCarrierCold:verifyCold}=await import(pathToFileURL(join(tmp,'native-friends-carrier-signed.mjs')).href);
  const [tx,rx]=await Promise.all(['friends-bff-native-pb3.wasm','friends-bff-native-pa7-measured.wasm'].map(n=>readFile(join(source,n))));
  return await fn(open,tx,rx,verifyCold);
 }finally{await rm(tmp,{recursive:true,force:true});}
};
async function pair(open,tx,rx,ttlMs=60000){
 const a=await open({binary:tx,role:'native-tx'}),b=await open({binary:rx,role:'native-rx'}),q=[[],[]];
 const s=new Session({core:a,role:'native-tx',room,ttlMs,send:f=>q[1].push(f)}),d=new Session({core:b,role:'native-rx',room,ttlMs,send:f=>q[0].push(f)});
 async function deliver(i){const f=q[i].shift();A(f);return (i?d:s).receive(f.buffer);}
 async function hello(){s.hello();d.hello();await deliver(0);await deliver(1);}
 async function ready(){s.ready();await deliver(1);d.ready();await deliver(0);}
 async function start(){s.start();await deliver(1);d.start();await deliver(0);}
 function end(){s.close();d.close();a.free();b.free();}
 return {a,b,s,d,q,deliver,hello,ready,start,end};
}
test('fixed actual native Friends roles, binaries and no caller firmware/trace', {skip:!source},()=>fixture(async(open,tx,rx)=>{
 for(const [binary,role] of [[tx,'native-rx'],[rx,'native-tx']])await A.rejects(open({binary,role}),/pin mismatch/);
 const wrong=Uint8Array.from(tx);wrong[0]^=1;await A.rejects(open({binary:wrong,role:'native-tx'}),/pin mismatch/);
 await A.rejects(open({binary:tx,role:'native-tx',firmware:Uint8Array.of(1)}),/Only exact/);
 const original=Uint8Array.from(tx),g=await open({binary:tx,role:'native-tx'});A.deepEqual(Uint8Array.from(tx),original);const mutable=original.slice(),pending=open({binary:mutable,role:'native-tx'});mutable.fill(0);const isolated=await pending;A(isolated.ready());isolated.free();try{A.throws(()=>new Session({core:g,role:'native-rx',room,send(){}}),/role/);A(g.ready());}finally{g.free();}
}));
test('actual native Friends ready lease cannot revive with stale signed Start', {skip:!source},()=>fixture(async(open,tx,rx)=>{
 const k=await pair(open,tx,rx,250);try{
  await k.hello();await k.ready();A(k.s.start());await k.deliver(1);await new Promise(r=>setTimeout(r,300));
  A(k.s.closed&&k.d.closed);A(!k.d.start());A.equal(k.a.progress().edges,0);A.equal(k.b.progress().measuredCycles,4000);
 }finally{k.end();}
}));
test('actual native source emits bounded chunks, duplicate ack fails before receiver CPU advances', {skip:!source},()=>fixture(async(open,tx,rx)=>{
 const k=await pair(open,tx,rx);try{
  await k.hello();await k.ready();await k.start();for(let i=0;i<24;i++)A(await k.s.tickTx());
  A(k.s.sendNext());A(!k.s.sendNext());await k.deliver(1);const old=k.q[0][0].slice();await k.deliver(0);
  A(!await k.s.receive(old.buffer));A(k.s.closed);A.equal(k.a.progress().edges,12264);A.equal(k.b.progress().measuredCycles,4000);A(!k.d.approveRx());
 }finally{k.end();}
}));

test('actual generated PA7 cold checkpoint pair is owned before oracle await; altered and swapped rejected', {skip:!source},()=>fixture(async(open,tx,rx,verifyCold)=>{
 const a=await open({binary:tx,role:'native-tx'}),b=await open({binary:rx,role:'native-rx'}),base=b.checkpoint();
 try{
  a.begin();b.begin();for(let i=0;i<24;i++)a.tickTx();const raw=await a.takeTrace();await b.stageTrace(raw.edges,raw.end);b.approve();for(let i=0;i<504;i++)b.tickRx();await b.terminal();
  const end=b.checkpoint();try{const saved=b.exportColdFixture(base,end),owned=structuredClone(saved);const pending=verifyCold({txBinary:tx,rxBinary:rx,saved});saved.displaced.state[100]^=1;
   const pass=await pending;A(pass.coldBaseline&&pass.coldDisplaced&&!pass.stockVerified&&!pass.unlocks);await A.rejects(verifyCold({txBinary:tx,rxBinary:rx,saved}),/oracle mismatch/);
   await A.rejects(verifyCold({txBinary:tx,rxBinary:rx,saved:{baseline:owned.displaced,displaced:owned.baseline}}),/oracle mismatch/);
  }finally{b.releaseCheckpoint(end);}
 }finally{b.releaseCheckpoint(base);a.free();b.free();}
}));
