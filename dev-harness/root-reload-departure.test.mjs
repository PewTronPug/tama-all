import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {prepareRootGameDeparture} from '../root-game-departure.mjs';

const root=new URL('../',import.meta.url);
const app=readFileSync(new URL('app.js',root),'utf8');
const section=(text,start,finish)=>{
 const from=text.indexOf(start),to=text.indexOf(finish,from+start.length);
 assert(from>=0&&to>from,'source handlers moved');
 return text.slice(from,to);
};
const reset=source=>section(source,"$('#reset').onclick = async", 'function setSmartFullscreen');

test('historical root Launch and Reset proceed after unacknowledged saves (generated pre-fix reproduction)',async t=>{
 let previous;
 try{previous=execFileSync('git',['show','43a3433:app.js'],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']});}catch{t.skip('Historical private pre-fix commit is not included in the public release');return;}
 const nodes={},events=[];
 const env={core:{},activeRom:{id:'A',model:'on'},model:'on',MODELS:{on:{}},launchPending:false,
  rtcChangePending:false,companionPointsOwner:null,labNavigationPending:false,rootDeparturePending:false,
  renderRtcInfo(){},resumeAudio(){},$:id=>nodes[id]??={dataset:{}},KIDS_PLAY:false,isOfflineRtcPaused:()=>false,
  classicClockModel:()=>false,t7NormalModel:()=>false,releaseAllButtons(){},isPix:()=>false,toast(){},
  saveState:async()=>{events.push('false save');return false;},
  stop:o=>events.push(o?.save===false?'freed':'unawaited stop')};
 // Execute the historical pre-construction launch branch only.
 const prelude=section(previous,'async function launchDevice(', '    if (recover && launchModel');
 runInNewContext(prelude+' }finally{} }',env);
 await env.launchDevice();assert.deepEqual(events,['false save','freed']);
 env.launchDevice=()=>events.push('new launch');
 runInNewContext(reset(previous),env);
 for(const [model,wanted] of [['on',['false save','freed','new launch']],['fouru',['unawaited stop','new launch']],['ps',['unawaited stop','new launch']]]){
  events.length=0;env.model=model;env.activeRom.model=model;env.launchPending=false;
  await nodes['#reset'].onclick();assert.deepEqual(events,wanted);
 }
});

test('actual root Launch and Reset cannot reach native initialization before the old checkpoint acknowledges',async()=>{
 const exit=section(app,'let rootDeparturePending=false','function renderRtcInfo()');
 const launch=section(app,'async function launchDevice(', "    if(launchModel==='smart'){");
 // Count the exact boundary immediately before model-specific initialization.
 const code=exit+launch+" beginCandidate({fresh,launchModel}); }finally{launchPending=false;} }"+reset(app);
 for(const [model,trigger,decision,protectedPreview] of [
  ['on','launch','false',false],['paradise','launch','success',false],['smart','launch','failure',false],
  ['fouru','reset','false',false],['ps','reset','success',false],['pix','reset','success',true],
  ['on','launch','stale',false]
 ]){
  const rom={id:'old',hash:'original',model},events=[],nodes={};
  let acknowledge,rejectSave;
  const save=()=>new Promise((resolve,reject)=>{events.push('save:'+env.activeRom.id);acknowledge=resolve;rejectSave=reject;});
  const old={setActive:()=>events.push('pause'),takeAudio(){}};
  const smart={pause:()=>events.push('pause'),saveGame:save};
  const env={prepareRootGameDeparture,model,activeRom:rom,MODELS:{[model]:{}},$:(id)=>nodes[id]??={hidden:false},
   core:model==='smart'?null:old,smartSession:model==='smart'?smart:null,smartPlaying:model==='smart',
   launchPending:false,rtcChangePending:false,companionPointsOwner:null,labNavigationPending:false,
   renderRtcInfo(){},resumeAudio(){},paradiseResumeChoice:null,KIDS_PLAY:false,protectCheckpoint:protectedPreview,
   recoveryPreview:false,durableModel:()=>model!=='pix',isPix:x=>x==='pix',running:true,phoneControl:{},
   phoneCamera:null,pixSpeaker:null,emulationSpeed:1,raf:0,cancelAnimationFrame(){},releaseAllButtons(){},clearPixTouch(){},
   stopParadiseVoices(){},stopLegacyToneForParadise(){},updateStatus(){},toast:m=>events.push('refused:'+m),
   saveState:save,stop:o=>{assert.equal(o.save,false);events.push('freed');env.core=null;env.smartSession=null;},
   beginCandidate:({fresh,launchModel})=>{assert.equal(launchModel,model);events.push(fresh?'fresh candidate':'candidate');}};
  runInNewContext(code,env);
  const pending=trigger==='reset'?nodes['#reset'].onclick():env.launchDevice();
  if(protectedPreview){await pending;assert.deepEqual(events,['freed','fresh candidate']);continue;}
  assert.deepEqual(events,['pause','save:old']);
  assert.equal(env.core??env.smartSession,model==='smart'?smart:old);
  if(decision==='stale')env.activeRom={...rom}; // same labels, different selected owner
  if(decision==='failure')rejectSave(Error('checkpoint failed'));else acknowledge(decision!=='false');
  await pending;
  if(decision==='success')assert.deepEqual(events,['pause','save:old','freed','candidate']);
  else{
   assert(!events.includes('freed'));assert(!events.includes('candidate'));
   assert.equal(env.core??env.smartSession,model==='smart'?smart:old);
   assert(events.some(x=>x.startsWith('refused:')));
  }
 }
});
