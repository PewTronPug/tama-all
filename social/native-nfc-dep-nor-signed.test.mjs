// Real fixed generated native mode6 CPU and generated phone fixture.
// In-memory frames only here; signed actual browsers tested separately.
import {test} from 'node:test';import A from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,copyFile,rm} from 'node:fs/promises';
import {join} from 'node:path';import {tmpdir} from 'node:os';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
import {GeneratedNfcDepNorSession as Session} from '../labs/native-link-diagnostic/pn512-dep-nor-session.mjs';
const source=process.env.TAMA_D1_FIXTURES,room='11111111-1111-4111-8111-111111111111';
async function fixture(fn){
 const tmp=await mkdtemp(join(tmpdir(),'dep-nor-signed-'));try{
  const raw=await readFile(join(source,'nfc-generated-dep-nor.mjs'));A.equal(createHash('sha256').update(raw).digest('hex'),'dd6e197c2cf50e933dc197b58dfabcbc18b6b7ae2799d07a94d8c19be91a234a');
  let text=raw.toString();for(const name of ['function frames(','async function fixedReference(','function program(']){A.equal(text.split(name).length,2);text=text.replace(name,'export '+name);}
  await writeFile(join(tmp,'nfc-generated-dep-nor-fixture.mjs'),text);await copyFile(new URL('./native-nfc-dep-nor-signed.mjs',import.meta.url),join(tmp,'native-nfc-dep-nor-signed.mjs'));
  for(const n of ['nfc-dep-phone.mjs','native-byte-length.mjs'])await copyFile(join(source,n),join(tmp,n));
  const m=await import(pathToFileURL(join(tmp,'native-nfc-dep-nor-signed.mjs')).href),phone=await readFile(join(source,'nfc-dep-phone-generated.wasm')),bins={};for(const model of ['fouru','fouruplus'])bins[model]=await readFile(join(source,model+'-pn512-paced-disposable.wasm'));
  return await fn(m,phone,bins);
 }finally{await rm(tmp,{recursive:true,force:true});}
}
async function pair(m,phone,bins,model,ttlMs=60000){
 const a=await m.openGeneratedDepNorGuest({model,hostBinary:bins[model],phoneBinary:phone}),b=await m.openGeneratedDepNorPhone({model,binary:phone}),q=[[],[]];
 const s=new Session({core:a,model,role:'native-guest',room,ttlMs,send:f=>q[1].push(f)}),d=new Session({core:b,model,role:'generated-phone',room,ttlMs,send:f=>q[0].push(f)});
 const forward=i=>{const f=q[i].shift();A(f);return (i?d:s).receive(f);};
 function hello(){s.hello();d.hello();forward(0);forward(1);}
 function ready(){s.ready();forward(1);d.ready();forward(0);}
 function start(){s.start();forward(1);d.start();forward(0);}
 function close(){s.close();d.close();a.free();b.free();}
 return {a,b,s,d,q,forward,hello,ready,start,close};
}
test('native generated mode6 ownership and family pins independent',{skip:!source},()=>fixture(async(m,phone,bins)=>{
 for(const model of ['fouru','fouruplus']){
  const host=Uint8Array.from(bins[model]),p=Uint8Array.from(phone),pending=m.openGeneratedDepNorGuest({model,hostBinary:host,phoneBinary:p});host.fill(0);p.fill(0);const a=await pending;try{A(a.ready());A.equal(a.progress().cycles,'600');A.throws(()=>new Session({core:a,model,role:'generated-phone',room,send(){}}),/role/);}finally{a.free();}
  await A.rejects(m.openGeneratedDepNorGuest({model,hostBinary:bins[model==='fouru'?'fouruplus':'fouru'],phoneBinary:phone}),/pin mismatch/);
 }
}));
test('actual native mode6 request and due clocks freeze while awaiting remote phone, wrong exact cycle refused',{skip:!source},()=>fixture(async(m,phone,bins)=>{
 for(const model of ['fouru','fouruplus']){
  const k=await pair(m,phone,bins,model);try{
   k.hello();k.ready();k.start();while(k.s.wait!=='plan')A(k.s.tickGuest());const before=k.a.progress();A(!k.s.tickGuest());A.deepEqual(k.a.progress(),before);A(k.forward(1));A(k.d.respond());A(k.forward(0));
   while(k.s.wait!=='delivery')A(k.s.tickGuest());const due=k.a.progress();A.equal(Number(due.cycles),Number(before.cycles)+9000);A(!k.s.tickGuest());const forged=JSON.parse(k.q[1].shift());forged.cycle++;A(!k.d.receive(JSON.stringify(forged)));A(k.d.closed);A.deepEqual(k.a.progress(),due);
  }finally{k.close();}
 }
}));
test('actual native generated lease expiry and duplicate-key control cannot start guest',{skip:!source},()=>fixture(async(m,phone,bins)=>{
 const k=await pair(m,phone,bins,'fouru',250);try{k.hello();k.ready();A(k.s.start());k.forward(1);await new Promise(r=>setTimeout(r,300));A(k.s.closed&&k.d.closed);A.equal(k.a.progress().cycles,'600');}finally{k.close();}
 const q=await pair(m,phone,bins,'fouruplus');try{q.s.hello();const raw=q.q[1].shift();A(!q.d.receive(raw.replace('"v":12','"v":1,"v":12')));A(q.d.closed);A.equal(q.a.progress().cycles,'600');}finally{q.close();}
}));
