import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mountCompanion} from './workspace-tab.mjs';
import {assetPreview} from './asset-preview.mjs';
import {createCompanionHook} from './player-hook.mjs';
import {createCompanionStore} from './local-store.mjs';

const require=createRequire(import.meta.url);
const {IDBFactory}=require('fake-indexeddb');
const {parseHTML}=require('linkedom');
const setup=()=>{
 const {document,window}=parseHTML('<div id="mount"></div>');
 Object.assign(globalThis,{document,indexedDB:new IDBFactory()});
 const {HTMLSelectElement}=window;
 // DOM fixture library doesn't implement the native select.value setter.
 const p=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value');
 Object.defineProperty(HTMLSelectElement.prototype,'value',{configurable:true,get(){return Array.from(this.options).find(o=>o.hasAttribute('selected'))?.value??this.options[0]?.value??'';},set(v){for(const o of this.options)o.toggleAttribute('selected',o.value===v);}});
 const root=document.getElementById('mount');
 return {root,window,dispose:()=>Object.defineProperty(HTMLSelectElement.prototype,'value',p)};
};
const eventually=async f=>{for(let i=0;i<100&&!f();i++)await new Promise(r=>setTimeout(r,5));assert(f());};
test('normal shell changes device and ROM scope; Kids is not mounted',async()=>{
 const {root,dispose}=setup();
 try{
  const sync=createCompanionHook(root), show=device=>sync({device,romId:'A',visible:true,profileRestricted:false});
  for(const id of ['paradise','idl','fouru','on','ps','id','fouruplus','pluscolor','p1','p2','tamago','friends','smart','pix','pixparty']){
   show(id);assert.equal(root.querySelectorAll('details').length,1);
   assert.match(root.textContent,/Locked|Read-Only/);
  }
  show('p1');assert(!root.textContent.includes('Locked'));
  sync({device:'ps',romId:'A',visible:true,profileRestricted:true});assert(root.hidden);assert.equal(root.childElementCount,0);
 }finally{dispose();}
});
test('real workspace entry saves a P’s design only to this IDB scope',async()=>{
 const {root,window,dispose}=setup();
 let stop;
 try{
  stop=mountCompanion(root,{id:'ps',scope:'slot:a'});
  const details=root.querySelector('details');details.open=true;details.dispatchEvent(new window.Event('toggle'));
  await eventually(()=>root.querySelector('canvas'));
  const save=[...root.querySelectorAll('button')].find(x=>x.textContent==='Save local design');assert(save);save.click();
  await eventually(()=>root.textContent.includes('Design saved in Pocket Designer only.'));
  const a=await createCompanionStore({scope:'slot:a',deviceId:'ps'}).read();
  const b=await createCompanionStore({scope:'slot:b',deviceId:'ps'}).read();
  assert.equal(a.designs.length,1);assert.equal(b.designs.length,0);assert.equal(a.log[0].acceptedByGuest,false);
  const log=[...root.querySelectorAll('button')].find(x=>x.textContent==='Transfer Log');log.click();
  assert.match(root.textContent,/Guest receipt: no/);
  assert(![...root.querySelectorAll('button')].some(x=>/send to/i.test(x.textContent)));
 }finally{stop?.();dispose();}
});
test('local backup restores and undoes, rejects cross-model and concurrent changes',async()=>{
 const idb=new IDBFactory(), make=deviceId=>createCompanionStore({idb,scope:'draft',deviceId});
 const a=make('ps'),b=make('idl');
 await a.update(s=>({...s,notes:'one'}),await a.readView());const before=await a.snapshot();const beforeView=await a.readView();
 await a.update(s=>({...s,notes:'two'}),beforeView);const second=await a.snapshot();
 await a.restore(before,await a.readView());assert.equal((await a.read()).notes,'one');
 await a.restore(second,await a.readView());assert.equal((await a.read()).notes,'two');
 await assert.rejects(b.restore(second),/match/);
 await assert.rejects(a.restore(before,beforeView),/changed/);
 assert.equal((await a.read()).notes,'two');
 const shape=await b.read();assert.equal(shape.notes,'');
});
test('three Batch B workspaces keep local designs separate and never accept as guest',async()=>{
 const {root,window,dispose}=setup();
 try{
  for(const id of ['paradise','id','idl']){
   const stop=mountCompanion(root,{id,scope:'draft'});
   try{
    const details=root.querySelector('details');details.open=true;details.dispatchEvent(new window.Event('toggle'));
    await eventually(()=>root.querySelector('canvas'));
    assert.equal(root.textContent.includes('Photo Dress'),id==='id');
    [...root.querySelectorAll('button')].find(x=>x.textContent==='Save local design').click();
    await eventually(()=>root.textContent.includes('Design saved in Companion only.'));
    const v=await createCompanionStore({scope:'draft',deviceId:id}).read();
    assert.equal(v.designs.length,1);assert.equal(v.log[0].acceptedByGuest,false);assert.equal(v.log[0].persistedAfterReload,false);
    const other=await createCompanionStore({scope:'other',deviceId:id}).read();
    assert.equal(other.designs.length,0);
   }finally{stop();}
  }
 }finally{dispose();}
});

test('artwork filter distinguishes missing local art from exact reference and resets per device',()=>{
 const {root,window,dispose}=setup();
 try{
  const fly=assetPreview(root,{device:'paradise',name:'Paradise'});
  const set=(field,value)=>{
   const select=root.querySelector('select[aria-label="'+field+'"]');
   select.value=value;select.dispatchEvent(new window.Event('change'));return select;
  };
  const list=()=>Array.from(root.querySelector('select[aria-label="Item or pack to preview"]').options).map(o=>o.value);
  const status=()=>root.querySelector('[role="status"]').textContent;
  set('Artwork','missing');
  assert(!list().includes('lab-item:party-tiara'));
  assert(list().includes('craft:lantern'));
  set('Artwork','online');
  set('Category','lab-item');
  assert(list().includes('lab-item:party-tiara'));
  assert(!list().includes('craft:lantern'));
  assert.equal(status(),'4 results');
  fly('craft','lantern');
  assert.equal(root.querySelector('select[aria-label="Artwork"]').value,'all');
  assert.equal(root.querySelector('select[aria-label="Item or pack to preview"]').value,'craft:lantern');
  root.replaceChildren();
  assetPreview(root,{device:'friends',name:'Friends'});
  assert.equal(root.querySelector('select[aria-label="Artwork"]').value,'all');
  set('Artwork','offline');
  assert.deepEqual(list(),['hardware:eu-device']);
  assert.equal(status(),'1 result');
 }finally{dispose();}
});

test('Pocket Designer editing restores controls and updates only the selected local record',async()=>{
 const {root,window,dispose}=setup();let stop;
 try{
  const store=createCompanionStore({scope:'ps-edit',deviceId:'ps'});
  const first={id:'rice-bowl',kind:'meal',name:'Berry bowl',price:20,pattern:'dots',baseColor:'#F8D1E0',patternColor:'#F7B15C',toppings:['berry']};
  const second={...first,name:'Herb bowl',toppings:['herbs']};
  await store.update(s=>({...s,designs:[first,second]}),await store.readView());
  stop=mountCompanion(root,{id:'ps',scope:'ps-edit'});
  const details=root.querySelector('details');details.open=true;details.dispatchEvent(new window.Event('toggle'));
  const find=label=>root.querySelector('[aria-label="'+label+'"]');
  const pick=(label,value)=>{const x=find(label);x.value=value;x.dispatchEvent(new window.Event('change'));return x;};
  const click=label=>[...root.querySelectorAll('button')].find(x=>x.textContent===label).click();
  await eventually(()=>find('Saved Pocket Designer design'));
  pick('Saved Pocket Designer design','1');
  assert.equal(find('Pocket Designer name').value,'Herb bowl');
  assert.equal(find('First topping').value,'herbs');
  assert.equal(find('Pattern').value,'dots');
  const name=find('Pocket Designer name');
  name.value='Kitchen herbs';name.dispatchEvent(new window.Event('input'));
  click('Update selected design');
  await eventually(()=>root.textContent.includes('Saved changes to this local design.'));
  const after=await store.readView();
  assert.deepEqual(after.state.designs,[first,{...second,name:'Kitchen herbs'}]);
  assert.equal(after.state.log[0].acceptedByGuest,false);
  click('Undo last Companion change');
  await eventually(()=>root.textContent.includes('Companion restored to its previous state.'));
  assert.deepEqual((await store.read()).designs,[first,second]);
 }finally{stop?.();dispose();}
});

test('review rejects malformed backup receipts before an import can be approved',async()=>{
 const {reviewCompanionBackup}=await import('./local-store.mjs');
 const idb=new IDBFactory(),context={deviceId:'ps',scope:'generated-ps'};
 const store=createCompanionStore({idb,...context});
 const pristine=await store.snapshot();
 assert.deepEqual(reviewCompanionBackup(pristine,context),pristine.data);
 const forged={deviceId:'ps',mode:'simulated',acceptedByGuest:true,persistedAfterReload:false,recordKind:'item',payloadHash:'0'.repeat(64),timestamp:'2026-12-20T04:00:00Z'};
 for(const invalid of [
  {...pristine,version:7},{...pristine,scope:'different'},{...pristine,deviceId:'id'},
  {...pristine,data:null},{...pristine,data:{...pristine.data,coins:-1}},
  {...pristine,data:{...pristine.data,log:[forged]}}
 ]){
  assert.throws(()=>reviewCompanionBackup(invalid,context));
  await assert.rejects(()=>store.restoreWithUndo(invalid));
  assert.deepEqual(await store.snapshot(),pristine);
 }
});

test('Companion calls live points only when the Meets host provides the real game callback',async()=>{
 const {root,dispose}=setup();let stop;
 try{
  const calls=[];
  stop=mountCompanion(root,{id:'on',scope:'fake-meets',openMeetsView:()=>{},readMeetsPoints:()=>100,useMeetsPoints:async arg=>{
   calls.push(arg);return arg.undo?{after:100}:{after:150,added:50};
  }});
  const find=t=>[...root.querySelectorAll('button')].find(n=>n.textContent===t);
  const amt=root.querySelector('[aria-label="Gotchi Points to add"]');
  Object.defineProperty(amt,'valueAsNumber',{value:50});
  find('Check game balance').click();
  await eventually(()=>root.textContent.includes('Current in-game balance: 100 Gotchi Points.'));
  assert.deepEqual(calls,[]);
  find('Add points to game').click();
  await eventually(()=>root.textContent.includes('New balance: 150.'));
  find('Undo game points change').click();
  await eventually(()=>root.textContent.includes('Game points restored to 100.'));
  assert.deepEqual(calls,[{amount:50,undo:false},{amount:50,undo:true}]);
  assert.equal(find('Transfer to Game').getAttribute('data-receipt-only'),'true');
  stop();stop=mountCompanion(root,{id:'on',scope:'standalone'});
  assert.equal(find('Add points to game'),undefined);
 }finally{stop?.();dispose();}
});

test('native Meets balance controls never mount in draft mode, another device, or Kids Mode',async()=>{
 const {createCompanionHook}=await import('./player-hook.mjs');
 const {root,dispose}=setup();
 const sync=createCompanionHook(root);
 const native={visible:true,openMeetsView:()=>{},readMeetsPoints:()=>42,useMeetsPoints:()=>assert.fail('should not write')};
 const has=t=>[...root.querySelectorAll('button')].some(n=>n.textContent===t);
 try{
  sync({...native,device:'on'});
  assert.equal(has('Check game balance'),false);
  sync({...native,device:'on',romId:'test-on-1'});
  assert.equal(has('Check game balance'),true);
  sync({...native,device:'pix',romId:'test-pix'});
  assert.equal(has('Check game balance'),false);
  assert.equal(has('Add points to game'),false);
  sync({...native,device:'on',romId:'test-on-2'});
  assert.equal(has('Check game balance'),true);
  sync({...native,device:'on',romId:'test-on-2',profileRestricted:true});
  assert.equal(root.hidden,true);
  assert.equal(has('Check game balance'),false);
 }finally{sync({visible:false});dispose();}
});

test('Classic game checkpoint read is scoped to an actual P1/P2 slot with no transfer controls',async()=>{
 const {createCompanionHook}=await import('./player-hook.mjs');
 const {root,window,dispose}=setup();
 const sync=createCompanionHook(root);
 const opts={visible:true};
 const expand=()=>{const panel=root.querySelector('details');panel.open=true;panel.dispatchEvent(new window.Event('toggle'));};
 const find=t=>[...root.querySelectorAll('button')].find(x=>x.textContent===t);
 try{
  let finish;const pending=new Promise(r=>finish=r);
  sync({...opts,device:'p1',romId:'p1:demo',readClassicCheckpoint:()=>pending});
  expand();await eventually(()=>Boolean(find('Check game checkpoint')));
  find('Check game checkpoint').click();
  assert.equal(find('Transfer to Game'),undefined);
  sync({...opts,device:'p2',romId:'p2:demo',readClassicCheckpoint:async()=>null});
  finish(1000);
  expand();await eventually(()=>Boolean(find('Check game checkpoint')));
  assert(!root.textContent.includes('Last game checkpoint'));
  find('Check game checkpoint').click();
  await eventually(()=>root.textContent.includes('No checkpoint found for this game slot.'));
  assert.equal(find('Transfer to Game'),undefined);
  sync({...opts,device:'p2'});expand();await eventually(()=>root.textContent.includes('milestones'));
  assert.equal(find('Check game checkpoint'),undefined);
 }finally{sync({visible:false});dispose();}
});

test('only a selected original Pix game can request native camera controls, never a preview or Party',()=>{
 const {root,dispose}=setup();const sync=createCompanionHook(root);
 const t='Open game camera controls';let opens=0;
 const find=()=>[...root.querySelectorAll('button')].find(x=>x.textContent===t);
 const args={visible:true,openPixCameraControls:()=>{opens++;throw Error('Launch or resume your original Pix game.');}};
 try{
  sync({...args,device:'pix'});assert.equal(find(),undefined);
  sync({...args,device:'pixparty',romId:'party'});assert.equal(find(),undefined);
  sync({...args,device:'pix',romId:'original'});assert.equal(opens,0);
  find().click();assert.equal(opens,1);
  assert.match(root.textContent,/Launch or resume your original Pix game/);
  const lock=[...root.querySelectorAll('button')].find(x=>x.textContent==='Transfer to Game');
  assert.equal(lock.getAttribute('data-receipt-only'),'true');
  sync({...args,device:'pix',romId:'original',profileRestricted:true});
  assert.equal(find(),undefined);assert.equal(opens,1);
 }finally{sync({visible:false});dispose();}
});

test('Smart card panel uses an explicit native save only in its selected regular slot',async()=>{
 const {root,dispose}=setup();const sync=createCompanionHook(root);
 const find=()=>[...root.querySelectorAll('button')].find(x=>x.textContent==='Save Smart game now');
 let calls=0;const opts={visible:true,saveSmartBeforeCard:async()=>{calls++;}};
 try{
  sync({...opts,device:'smart'});assert.equal(find(),undefined);
  sync({...opts,device:'fouru',romId:'fouru'});assert.equal(find(),undefined);
  sync({...opts,device:'smart',romId:'smart'});assert.equal(calls,0);
  find().click();await eventually(()=>root.textContent.includes('No card was installed.'));
  assert.equal(calls,1);
  const transfer=[...root.querySelectorAll('button')].find(x=>x.textContent==='Transfer to Game');
  assert.equal(transfer.getAttribute('data-receipt-only'),'true');
  sync({...opts,device:'smart',romId:'smart',profileRestricted:true});
  assert.equal(find(),undefined);assert.equal(calls,1);
 }finally{sync({visible:false});dispose();}
});

test('Companion backup button is explicit, regular-mode, and scoped to supported game slots',async()=>{
 const {root,dispose}=setup();const sync=createCompanionHook(root);
 const find=()=>[...root.querySelectorAll('button')].find(x=>x.textContent==='Download game checkpoint');
 let count=0;const opts={visible:true,exportGameCheckpoint:async()=>{count++;}};
 try{
  for(const device of ['tamago','friends','pluscolor','ps','id','idl','fouru','fouruplus']){
   sync({...opts,device});assert.equal(find(),undefined);
   sync({...opts,device,romId:device+':slot'});find().click();
   await eventually(()=>root.textContent.includes('Checkpoint download requested.'));
   assert.equal([...root.querySelectorAll('button')].find(x=>x.textContent==='Transfer to Game').getAttribute('data-receipt-only'),'true');
  }
  sync({...opts,device:'friends',romId:'friends:slot',profileRestricted:true});assert.equal(find(),undefined);
  sync({...opts,device:'pix',romId:'other'});assert.equal(find(),undefined);
  assert.equal(count,8);
 }finally{sync({visible:false});dispose();}
});

test('a design receipt waiting on hashing cannot write after game slot remount',async()=>{
 const {root,window,dispose}=setup();
 const real=globalThis.crypto,descriptor=Object.getOwnPropertyDescriptor(globalThis,'crypto');
 let release,ended=false,stop,newStop;
 Object.defineProperty(globalThis,'crypto',{configurable:true,value:{subtle:{digest:(...args)=>new Promise(resolve=>{
  release=()=>resolve(real.subtle.digest(...args).finally(()=>{ended=true;}));
 })}}});
 try{
  stop=mountCompanion(root,{id:'ps',scope:'slot:before'});
  const details=root.querySelector('details');details.open=true;details.dispatchEvent(new window.Event('toggle'));
  await eventually(()=>root.querySelector('canvas'));
  [...root.querySelectorAll('button')].find(x=>x.textContent==='Save local design').click();
  assert.equal(typeof release,'function');
  stop();stop=null;
  newStop=mountCompanion(root,{id:'ps',scope:'slot:after'});
  const next=root.querySelector('details');next.open=true;next.dispatchEvent(new window.Event('toggle'));
  release();
  await eventually(()=>ended&&root.querySelector('canvas'));
  for(const scope of ['slot:before','slot:after']){
   const view=await createCompanionStore({scope,deviceId:'ps'}).readView();
   assert.equal(view.revision,0);assert.deepEqual(view.state.designs,[]);assert.deepEqual(view.state.log,[]);
  }
  assert.doesNotMatch(root.textContent,/Design saved|workspace changed/i);
 }finally{
  stop?.();newStop?.();Object.defineProperty(globalThis,'crypto',descriptor);dispose();
 }
});
