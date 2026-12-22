import {test} from 'node:test';
import assert from 'node:assert/strict';
import {eggStudy,validateStudy,planets,patterns} from './devices/lab-study.mjs';
import {inspectPsPack,samplePsPacks,validatePsPreview} from './devices/ps-pack-preview.mjs';
import {validateBatchBBackup} from './batch-b.mjs';
test('fictional egg studies render deterministic 8x8 patterns with strict input and no guest data',()=>{
 for(const planet of planets)for(const pattern of patterns){
  const o={planet,pattern,first:'rose',second:'mint',name:'Cloud Study'};
  const a=eggStudy(o);assert.deepEqual(eggStudy(o),a);
  assert.equal(a.mode,'fictional-local');assert(a.pixels.every(row=>row.length===8&&Object.isFrozen(row)));
  assert.deepEqual(validateStudy(a.record),a.record);assert.deepEqual(Object.keys(a.record).sort(),['first','name','pattern','planet','second','type']);
  validateBatchBBackup('paradise',[a.record]);
  assert.throws(()=>validateBatchBBackup('idl',[a.record]),/different model/);
 }
 assert.throws(()=>eggStudy({planet:'stock',pattern:'spots',first:'rose',second:'mint',name:'test'}));
 assert.throws(()=>validateStudy({...eggStudy({planet:'Sky',pattern:'spots',first:'rose',second:'mint',name:'test'}).record,raw:[1]}));
});
test('Pocket Designer local JSON is bounded, distinct and refuses unknown fields or native bytes',()=>{
 const p=samplePsPacks[0], t=JSON.stringify(p);
 assert.deepEqual(inspectPsPack(JSON.stringify(p,null,2)),p);
 assert.deepEqual(validatePsPreview({type:'ps-pack-preview',pack:p}),p);
 for(const invalid of [{...p,target:'id'},{...p,namespace:'tama-all-paradise-lab-v1'},{...p,source:'https://x.test'},{...p,entries:[{...p.entries[0],data:'data:image/png;base64,abcd'}]},{...p,entries:[p.entries[0],p.entries[0]]},{...p,entries:[{...p.entries[0],kind:'binary'}]}])assert.throws(()=>inspectPsPack(JSON.stringify(invalid)));
 assert.throws(()=>inspectPsPack(t.replace('"target":"ps"','"target":"ps","target":"ps"')),/Ambiguous/);
 assert.throws(()=>inspectPsPack(t+' '.repeat(8192)));
});
test('Paradise document job shuffles six unique papers and only rewards five correct',async()=>{
 const {createDocumentJob}=await import('./devices/paradise.mjs');
 const garden=new Set(['Egg hatch notes','Pond water chart','Seedling checklist']);
 const orders=new Set();
 for(let seed=0;seed<128;seed++){
  const g=createDocumentJob(seed);const names=[];
  assert.equal(g.action('invalid').attempts,0);
  for(let i=0;i<6;i++){
   const name=g.view().document;names.push(name);
   const expected=garden.has(name)?'garden':'workshop';
   const chosen=i<(seed%3)?(expected==='garden'?'workshop':'garden'):expected;
   assert.equal(g.action(chosen).attempts,i+1);
  }
  assert.equal(new Set(names).size,6);
  orders.add(names.join('|'));
  const out=g.view();
  assert.equal(out.score,6-seed%3);
  assert.equal(out.reward,seed%3<2?6:0);
  assert.equal(g.action('garden').attempts,6);
  assert.equal(g.view().document,null);
 }
 assert.ok(orders.size>50);
});
test('Paradise cleaning boards keep decals apart and pay only on three finished items',async()=>{
 const {createCleaningJob}=await import('./devices/paradise.mjs');
 const isDirt=x=>x==='dust'||x==='mud';
 for(let seed=0;seed<128;seed++){
  const g=createCleaningJob(seed),bad=g.view().spots.findIndex(x=>x==='decal');
  assert.equal(g.view().spots.filter(isDirt).length,3);
  assert.equal(g.action(-1).attempts,0);
  assert.equal(g.action(bad).attempts,1);
  assert.equal(g.action(bad).attempts,1);
  const seen=new Set();
  for(let i=0;i<9;i++){
   const active=g.view();
   seen.add(active.itemName);
   assert.equal(active.status,'playing');
   assert.equal(g.action(active.spots.findIndex(isDirt)).score,i+1);
  }
  assert.equal(seen.size,3);
  assert.equal(g.view().reward,8);
  assert.equal(g.view().attempts,10);
  assert.equal(g.action(0).attempts,10);
  const lost=createCleaningJob(seed);
  lost.action(lost.view().spots.findIndex(x=>x==='decal'));
  const miss=lost.action(lost.view().spots.findIndex(x=>x==='clear'));
  assert.equal(miss.status,'lost');
  assert.equal(miss.reward,0);
 }
});
test('Watch Hanatchi has one visual odd face; A cycles and B scores without repeat rewards',async()=>{
 const {createWatchJob,watchFaces}=await import('./devices/paradise.mjs');
 assert.equal(new Set(Object.values(watchFaces).map(x=>x[0])).size,4);
 for(let seed=0;seed<128;seed++){
  const job=createWatchJob(seed);
  for(let i=0;i<5;i++)assert.equal(job.action('move').cursor,(i+1)%5);
  for(let row=0;row<4;row++){
   const faces=job.view().faces, odds=faces.map((x,i)=>faces.filter(y=>x===y).length===1?i:-1).filter(i=>i>=0);
   assert.equal(odds.length,1);
   const miss=row<seed%3;
   job.action(miss?(odds[0]+1)%5:odds[0]);
   assert.equal(job.view().attempts,row);
   assert.equal(job.action('confirm').attempts,row+1);
  }
  assert.equal(job.view().reward,seed%3<2?7:0);
  assert.equal(job.action('confirm').attempts,4);
  assert.equal(job.view().score,4-seed%3);
 }
});
test('Garden Hide & Seek does not expose the hiding spot after cover and pays only after two finds',async()=>{
 const {createHideJob}=await import('./devices/paradise.mjs');
 for(let seed=0;seed<128;seed++){
  const g=createHideJob(seed);
  [6,8,9].forEach((count,i)=>{
   const before=g.view();
   assert.equal(before.covers,count);
   assert.ok(before.visibleEgg>=0&&before.visibleEgg<count);
   assert.equal(g.action(before.visibleEgg).attempts,i);
   const hidden=g.action('hide');
   assert.equal(hidden.visibleEgg,null);
   assert.equal(g.action('hide').attempts,i);
   const miss=i<seed%3;
   const guess=miss?(before.visibleEgg+1)%count:before.visibleEgg;
   const after=g.action(guess);
   assert.equal(after.attempts,i+1);
   if(miss)assert.match(after.feedback,new RegExp('leaf '+(before.visibleEgg+1)+'[.]$'));
  });
  assert.equal(g.view().reward,seed%3<2?6:0);
  assert.equal(g.view().score,3-seed%3);
  assert.equal(g.action(0).attempts,3);
 }
});
test('Garden Petting rhythm keeps mixed 3/4/5 beat phrases, hides cues and scores only completed phrases',async()=>{
 const {createPetRhythm}=await import('./devices/paradise.mjs');
 for(let seed=0;seed<128;seed++){
  const g=createPetRhythm(seed);
  [3,4,5].forEach((n,i)=>{
   assert.equal(g.action('start').phase,'listen');
   assert.equal(g.action('pat').input.length,0);
   const beats=Array.from({length:n},()=>g.action('cue').beat);
   assert.equal(new Set(beats).size,2);
   assert.equal(g.action('again').preview,0);
   assert.deepEqual(Array.from({length:n},()=>g.action('cue').beat),beats);
   assert.equal(g.action('start').beat,null);
   assert.equal(g.action('cue').input.length,0);
   const miss=i<seed%3;
   beats.forEach((x,j)=>g.action(miss&&j===0?(x==='pat'?'rest':'pat'):x));
   assert.equal(g.view().attempts,i+1);
  });
  assert.equal(g.view().score,3-seed%3);
  assert.equal(g.view().reward,seed%3<2?6:0);
  assert.equal(g.action('pat').attempts,3);
 }
});
test('Garden curtain game requires a cue and scores A/B choices across four moods',async()=>{
 const {createGardenMood,gardenMoods}=await import('./devices/paradise.mjs');
 for(let seed=0;seed<128;seed++){
  const game=createGardenMood(seed), seen=new Set();
  for(let row=0;row<4;row++){
   assert.equal(game.action('confirm').attempts,row);
   assert.equal(game.view().cue,null);
   const mood=game.action('cue').cue;seen.add(mood);
   const answer=gardenMoods.indexOf(mood);
   const steps=row<seed%3?(answer+1)%3:answer;
   for(let i=0;i<steps;i++)game.action('move');
   assert.equal(game.action('confirm').attempts,row+1);
  }
  assert.equal(seen.size,3);
  assert.equal(game.view().reward,seed%3<2?6:0);
  assert.equal(game.action('confirm').attempts,4);
 }
});
test('Garden tone schedules original notes and closes the context once',async()=>{
 const {playGardenTone}=await import('./devices/paradise.mjs');
 const played=[];let close=0,end;
 class Audio {
  currentTime=1;destination={};resume(){return Promise.resolve();} close(){close++;}
  createOscillator(){return {frequency:{},connect(){},start(t){played.push([this.frequency.value,t]);},stop(){if(this.onended)end=this.onended;}};}
  createGain(){return {connect(){},gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}}};}
 }
 const stop=playGardenTone([300,400,500],()=>assert.fail('Audio should work'),Audio);
 assert.deepEqual(played.map(x=>x[0]),[300,400,500]);
 assert.ok(played[0][1]<played[1][1]&&played[1][1]<played[2][1]);
 end();stop();assert.equal(close,1);
 let failed=0;
 playGardenTone([300],()=>failed++,null);
 assert.equal(failed,1);
});

test('Fluffy Catch is solvable, bounded and only rewards the finished route',async()=>{
 const {createFluffyCatch}=await import('./devices/paradise.mjs');
 for(const seed of [0,1,11,10000,0xffffffff,...Array.from({length:500},(_,i)=>i*4093)]){
  const g=createFluffyCatch(seed);const duplicate=createFluffyCatch(seed);
  for(let i=0;i<6;i++){
   const {egg,altitude}=g.view();
   assert.deepEqual(g.view(),duplicate.view());
   assert.equal(g.action('invalid').attempts,i);
   assert.equal(g.view().reward,0);
   assert(Math.abs(egg-altitude)<=1);
   const action=egg===altitude?'glide':egg>altitude?'rise':'sink';
   assert.equal(g.action(action).score,i+1);duplicate.action(action);
  }
  assert.equal(g.view().reward,6);
  g.action('sink');assert.equal(g.view().attempts,6);
  const loss=createFluffyCatch(seed);
  for(let i=0;i<6;i++)loss.action(loss.view().egg===0?'rise':'sink');
  assert.equal(loss.view().status,'lost');assert.equal(loss.view().reward,0);
 }
 assert.throws(()=>createFluffyCatch(-1));
});

test('Egg Tree moves a separate bounded pad; only committed bounces can score',async()=>{
 const {createEggTree}=await import('./devices/paradise.mjs');
 assert.throws(()=>createEggTree(0x100000000));
 for(const seed of [0,1,43,0xffffffff]){
  const g=createEggTree(seed), loss=createEggTree(seed);
  for(let i=0;i<9;i++)g.action('left');
  assert.equal(g.view().pad,0);
  for(let i=0;i<9;i++)g.action('right');
  assert.equal(g.view().pad,4);
  for(let i=0;i<6;i++){
   while(g.view().pad!==g.view().landing)g.action(g.view().pad>g.view().landing?'left':'right');
   assert.equal(g.view().score,i);assert.equal(g.view().reward,0);
   assert.equal(g.action('bounce').score,i+1);
   if(loss.view().pad===loss.view().landing)loss.action(loss.view().pad===0?'right':'left');
   loss.action('bounce');
  }
  assert.equal(g.view().status,'won');assert.equal(g.view().reward,7);
  assert.equal(loss.view().status,'lost');assert.equal(loss.view().reward,0);
  assert.equal(g.action('bounce').attempts,6);
 }
});
