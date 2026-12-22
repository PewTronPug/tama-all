import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createLocalRowOps} from '../local-db-row-ops.mjs';
const require=createRequire(import.meta.url);
const {IDBFactory}=require('fake-indexeddb');
const file=readFileSync(process.env.MANUAL_PAIRING_SOURCE||new URL('../app.js',import.meta.url),'utf8');
const body=file.slice(file.indexOf(file.includes('let keyReview=')?'let keyReview=':'async function refreshKey()'),file.indexOf('async function loadWasm()'));
function deferred(){let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};}
async function setup(){
  const db=await new Promise(resolve=>{
    const req=new IDBFactory().open('synthetic'); req.onupgradeneeded=()=>req.result.createObjectStore('keys',{keyPath:'id'}); req.onsuccess=()=>resolve(req.result);
  });
  const ops=createLocalRowOps(db), nodes=new Map(), notes=[], downloads=[];
  const el=id=>{if(!nodes.has(id))nodes.set(id,{value:'',hidden:false,classList:{toggle(){}}});return nodes.get(id);};
  const initial={id:'slot-a',hash:'test-a',name:'A',model:'paradise'};
  let delay;
  const get=(...args)=>delay?delay.promise.then(()=>ops.get(...args)):ops.get(...args);
  const shell=new Function('$','get','put','putReviewed','toast','download',`let model='paradise',activeRom;
  ${body}
  return {set:(row)=>{activeRom=row;},refreshKey};`)(el,get,ops.put,ops.putReviewed,x=>notes.push(x),(...x)=>downloads.push(x));
  shell.set(initial);await shell.refreshKey();
  return {db,ops,el,shell,notes,downloads,initial,delayGet:(d)=>{delay=d;}};
}
function event(read){return {target:{files:[{size:8,text:read}],value:'synthetic'}};}
test('deferred placeholder file cannot pair a newly selected slot or reselected object',async()=>{
  for(const second of [{id:'slot-b',hash:'test-b',name:'B',model:'paradise'},{id:'slot-a',hash:'test-a',name:'A',model:'paradise'}]){
    const t=await setup(), started=deferred(), payload=deferred();
    const input=event(()=>{started.resolve();return payload.promise;});
    const run=t.el('#keyFile').onchange(input);
    await started.promise;t.shell.set(second);payload.resolve('00000000');await run;
    assert.deepEqual(await t.ops.all('keys'),[]);
    assert.match(t.notes.at(-1),/selected game changed/i); assert.equal(input.target.value,'');t.db.close();
  }
});
test('intervening opaque stored row cannot be replaced by delayed file import',async()=>{
  const t=await setup(), started=deferred(), payload=deferred();
  const run=t.el('#keyFile').onchange(event(()=>{started.resolve();return payload.promise;}));
  await started.promise;
  const peer={id:'test-a',hex:'11111111',updated:1};
  await t.ops.put('keys',peer); payload.resolve('00000000');await run;
  assert.deepEqual(await t.ops.get('keys','test-a'),peer);
  assert.match(t.notes.at(-1),/pairing record changed/i); t.db.close();
});
test('stale refresh/export produce no relabeled data',async()=>{
  const t=await setup(), wait=deferred();
  await t.ops.put('keys',{id:'test-a',hex:'00000000',romName:'A'});
  await t.shell.refreshKey();
  t.delayGet(wait); const download=t.el('#exportKey').onclick(), refresh=t.shell.refreshKey();
  t.shell.set({id:'slot-b',hash:'test-b',name:'B',model:'paradise'});wait.resolve();await Promise.all([refresh,download]);
  assert.equal(t.el('#keyInput').value,'');assert.deepEqual(t.downloads,[]); t.db.close();
});
test('manual placeholder pair persists and exports only in exact selected scope',async()=>{
  const t=await setup();
  t.el('#keyInput').value='00000000';await t.el('#saveKey').onclick();
  assert.equal((await t.ops.get('keys','test-a')).romHash,'test-a');
  assert.match(t.notes.at(-1),/paired/i);
  await t.el('#exportKey').onclick();
  assert.equal(t.downloads[0][1],'A.key'); assert.equal(await t.downloads[0][0].text(),'0x00000000\n'); t.db.close();
});

test('selection invalidated at pending write completion atomically rolls back',async()=>{
  const t=await setup(); let checks=0;
  await assert.rejects(t.ops.putReviewed('keys',{id:'test-a',opaque:'placeholder'},()=>true,{
    isCurrent:()=>++checks<5,
  }),/selected game/i);
  assert.equal(await t.ops.get('keys','test-a'),undefined);t.db.close();
});

test('switching Paradise slots clears old input before async review and blocks hidden/programmatic controls',async()=>{
  const t=await setup(),wait=deferred();
  await t.ops.put('keys',{id:'test-a',hex:'00000000',romName:'A'});
  await t.shell.refreshKey();assert.equal(t.el('#keyInput').value,'0x00000000');
  t.delayGet(wait);t.shell.set({id:'slot-b',hash:'test-b',name:'B',model:'paradise'});
  const refresh=t.shell.refreshKey();
  assert.equal(t.el('#keyInput').value,'');
  assert.match(t.el('#keyStatus').textContent,/checking/i);
  for(const id of ['keyInput','saveKey','keyFile','exportKey'])assert.equal(t.el('#'+id).disabled,true);
  let read=false;
  await t.el('#saveKey').onclick();
  await t.el('#keyFile').onchange(event(()=>{read=true;return '00000000';}));
  await t.el('#exportKey').onclick();
  assert.equal(read,false);assert.deepEqual(t.downloads,[]);
  wait.resolve();await refresh;
  assert.equal(await t.ops.get('keys','test-b'),undefined);
  assert.equal(t.el('#saveKey').disabled,false);t.db.close();
});
test('malformed or non-Paradise selection remains disabled',async()=>{
  const t=await setup();
  for(const row of [{...t.initial,model:'pix'},{...t.initial,id:''},{...t.initial,hash:''}]){
    t.shell.set(row);await t.shell.refreshKey();
    assert.equal(t.el('#saveKey').disabled,true);assert.match(t.el('#keyStatus').textContent,/select a paradise rom/i);
  }
  t.db.close();
});
