import {test} from 'node:test';
import assert from 'node:assert/strict';
import {atelierFor,createAtelierDesign} from './devices/id-atelier.mjs';
import {labPackPreview,makeLabCraft,labJobs,labTemplates,createLabJob} from './devices/paradise.mjs';
import {validateBatchBBackup} from './batch-b.mjs';

test('immutable iD previews; iD L cannot create or import any photo or movie category',()=>{
 for(const k of ['photo-dress','photo-background','movie']){
  assert(atelierFor('id').some(x=>x.id===k));assert(!atelierFor('idl').some(x=>x.id===k));
  assert.throws(()=>createAtelierDesign('idl',{kind:k}),/unavailable/);
  assert.throws(()=>validateBatchBBackup('idl',[{model:'idl',kind:k}]),/unavailable/);
 }
 for(const m of ['id','idl'])for(const {id:kind} of atelierFor(m)){
  const d=createAtelierDesign(m,{kind});assert(d.pixels.every(row=>row.length===8&&Object.isFrozen(row)));
 }
 assert.throws(()=>validateBatchBBackup('idl',[{model:'id',kind:'meal'}]),/different/);
});
test('Lab accepts only bounded local pack metadata, does not interpret game payloads',()=>{
 const valid={format:'tama-all-paradise-lab-v1',title:'Fall',items:[{name:'Kite',category:'Outside toy',neonOnly:true}]};
 assert.equal(labPackPreview(JSON.stringify(valid)).items[0].neonOnly,true);
 for(const invalid of [{...valid,raw:'bytes'},{...valid,items:[...valid.items,...valid.items]},{...valid,format:'4UQ1'},{...valid,title:'x'.repeat(61)}])assert.throws(()=>labPackPreview(JSON.stringify(invalid)));
 assert.throws(()=>labPackPreview(' '.repeat(32769)));
 assert.equal(makeLabCraft({template:'kite',base:'mint',accent:'gold',name:' Red kite '}).name,'Red kite');
 assert.throws(()=>makeLabCraft({template:'__proto__',base:'mint',accent:'gold',name:'Bad'}));
 assert.equal(labJobs.length,11);assert(Object.values(labTemplates).every(x=>x.length===9&&x.slice(1).every(r=>r.length===8)));
});

test('Food Factory is seeded, balanced, and closes after eight decisions',()=>{
 const a=createLabJob('factory',421),b=createLabJob('factory',421);
 const bad=createLabJob('factory',421);
 const conditions=[];
 for(let i=0;i<8;i++){
  const v=a.view();assert.deepEqual(v,b.view());
  conditions.push(v.tray.burnt);
  const right=v.tray.burnt?'reject':'serve',wrong=v.tray.burnt?'serve':'reject';
  const choice=i===0?wrong:right;
  assert.deepEqual(a.action(choice),b.action(choice));bad.action(i<2?wrong:right);
 }
 assert.equal(conditions.filter(Boolean).length,4);
 assert.deepEqual(a.view(),{kind:'factory',status:'won',attempts:8,score:7,limit:8,tray:null,reward:5});
 assert.equal(bad.view().reward,0);assert.equal(bad.view().status,'lost');
 a.action('serve');assert.equal(a.view().attempts,8);
});

test('Fossil dig validates actions, limits digs and updates cardinal clues',()=>{
 function map(seed){
  const found=[],inspect=createLabJob('fossils',seed),tail=createLabJob('fossils',seed);
  for(let i=0;i<12;i++){
   const v=(i<7?inspect:tail).action(i);
   if(v.tiles[i]==='fossil')found.push(i);
  }
  // A winning probe can terminate early only if it found all three already.
  assert.equal(found.length,3);return found;
 }
 for(const seed of [0,2,421,0xffffffff]){
  const found=map(seed),g=createLabJob('fossils',seed);
  const blank=Array.from({length:12},(_,i)=>i).find(i=>!found.includes(i));
  const near=i=>found.filter(j=>Math.abs(i%4-j%4)+Math.abs((i>>2)-(j>>2))===1);
  assert.equal(g.action('dig').attempts,0);
  assert.equal(g.action(blank).tiles[blank],near(blank).length);
  assert.equal(g.action(blank).attempts,1);
  for(const j of found)g.action(j);
  assert.equal(g.view().tiles[blank],0);
  assert.equal(g.view().reward,6);assert.equal(g.view().attempts,4);
  const lost=createLabJob('fossils',seed);
  for(const i of Array.from({length:12},(_,i)=>i).filter(i=>!found.includes(i)).slice(0,7))lost.action(i);
  assert.equal(lost.view().status,'lost');assert.equal(lost.action(found[0]).score,0);
 }
});

test('UFO rounds always have one exact three-battery solution and close after launch',async()=>{
 const {createUfoJob}=await import('./devices/paradise.mjs');
 for(let seed=0;seed<256;seed++){
  const g=createUfoJob(seed), {cells,target}=g.view(), choices=[];
  for(let i=0;i<4;i++)for(let j=i+1;j<5;j++)for(let k=j+1;k<6;k++)if(cells[i]+cells[j]+cells[k]===target)choices.push([i,j,k]);
  assert.equal(choices.length,1);
  assert.equal(g.action('launch').status,'playing');
  const answer=choices[0];
  for(const i of answer)g.action(i);
  const not=Array.from({length:6},(_,i)=>i).find(i=>!answer.includes(i));
  assert.equal(g.action(not).attempts,3);
  assert.equal(g.action(answer[0]).attempts,2);
  g.action(answer[0]);
  assert.equal(g.action('launch').reward,7);
  assert.equal(g.action(not).status,'won');
  const lost=createUfoJob(seed);
  for(const i of [not,...answer.slice(0,2)])lost.action(i);
  assert.equal(lost.action('launch').status,'lost');
  assert.equal(lost.view().reward,0);
 }
});

test('Atelier Station packs are bounded, edition-specific metadata; no IR bytes or iD-only iD L categories',async()=>{
 const {stationPacksFor,readStationPack}=await import('./devices/id-atelier.mjs');
 const [id]=stationPacksFor('id'),[idl]=stationPacksFor('idl');
 const p=readStationPack('id',JSON.stringify(id));
 assert.equal(p.items.length,3);
 validateBatchBBackup('id',[p]);
 assert.throws(()=>validateBatchBBackup('idl',[p]),/edition/);
 assert.throws(()=>readStationPack('idl',JSON.stringify({...id,model:'idl'})),/unavailable/);
 assert.throws(()=>readStationPack('id',JSON.stringify({...id,bytes:'native'})),/edition/);
 assert.throws(()=>readStationPack('idl',JSON.stringify({...idl,items:[idl.items[0],idl.items[0]]})),/repeat/);
 assert.throws(()=>readStationPack('idl',' '.repeat(8193)),/8 KiB/);
});
