import {test} from 'node:test';import assert from 'node:assert/strict';
import {prepareRootGameDeparture} from '../root-game-departure.mjs';
test('root departure pauses, awaits confirmed save before disposal, protected preview never saves',async()=>{
 const order=[];let release;
 const p=prepareRootGameDeparture({session:{},protectedCheckpoint:false,current:()=>true,pause:()=>order.push('pause'),save:()=>new Promise(r=>{release=r;order.push('save')}),dispose:()=>order.push('dispose')});
 assert.deepEqual(order,['pause','save']);release(true);assert.equal(await p,true);assert.deepEqual(order,['pause','save','dispose']);
 order.length=0;assert.equal(await prepareRootGameDeparture({session:{},protectedCheckpoint:true,current:()=>true,pause:()=>order.push('pause'),save:()=>{throw Error('protected')},dispose:()=>order.push('dispose')}),true);assert.deepEqual(order,['dispose']);
});
test('false, stale, rejection preserve previous session; exact documented Kids receipts only',async()=>{
 for(const [kidMode,legacyPix,result,expected] of [[false,false,true,true],[true,false,{revision:'12345678-1234-4123-8123-123456789abc'},true],[true,true,{revision:500},true],[true,false,{revision:500},false],[false,false,{revision:500},false],[true,true,{revision:-1},false],[false,false,undefined,false]]){
  let disposed=false;assert.equal(await prepareRootGameDeparture({kidMode,legacyPix,session:{},current:()=>true,pause(){},save:()=>result,dispose:()=>disposed=true}),expected);assert.equal(disposed,expected);
 }
 let current=true,disposed=false;assert.equal(await prepareRootGameDeparture({session:{},current:()=>current,pause(){},save:async()=>{current=false;return true},dispose:()=>disposed=true}),false);assert.equal(disposed,false);
 await assert.rejects(prepareRootGameDeparture({session:{},current:()=>true,pause(){},save:()=>Promise.reject(Error('CAS')),dispose:()=>disposed=true}),/CAS/);assert.equal(disposed,false);
});

test('actual root select and back handlers keep the previous slot through save acknowledgement',async()=>{
 const {readFileSync}=await import('node:fs'),{runInNewContext}=await import('node:vm');
 const source=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 const section=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b));
 const code=section('let rootDeparturePending=false','function renderRtcInfo()')+
   section('async function selectRom(row)','function renderActive()')+
   section("$('#backHome').onclick","$('#libraryButton').onclick");
 for(const mode of ['success','failed','stale','back']){
  const old={id:'A',name:'old',hash:'old-hash',model:'on'};
  const replacement={id:'B',name:'different',hash:'new-hash',model:'on'},nodes={},events=[];
  let acknowledge;
  const core={setActive:()=>events.push('pause'),takeAudio(){}};
  const env={prepareRootGameDeparture,core,activeRom:old,model:'on',MODELS:{on:{}},smartSession:null,
   labNavigationPending:false,companionPointsOwner:null,launchPending:false,rtcChangePending:false,
   protectCheckpoint:false,recoveryPreview:false,KIDS_PLAY:false,pixSpeaker:null,phoneCamera:null,phoneControl:{},
   running:true,emulationSpeed:1,raf:0,paradiseResumeChoice:null,durableModel:()=>true,cancelAnimationFrame(){},
   releaseAllButtons(){},clearPixTouch(){},stopParadiseVoices(){},stopLegacyToneForParadise(){},updateStatus(){},
   renderRtcInfo(){},renderActive(){},refreshKey(){},refreshShelf(){},show:page=>events.push(page),toast:m=>events.push(m),
   $:id=>nodes[id]??={},stop:o=>{assert.equal(o.save,false);events.push('free');env.core=null;},
   saveState:()=>new Promise(r=>{events.push('save:'+env.activeRom.id);acknowledge=r;})};
  runInNewContext(code,env);
  const pending=mode==='back'?nodes['#backHome'].onclick():env.selectRom(replacement);
  assert.deepEqual(events,['pause','save:A']);
  assert.equal(env.core,core);assert.equal(env.activeRom,old);
  if(mode==='stale')env.activeRom={...replacement,id:'C'};
  acknowledge(mode!=='failed');const result=await pending;
  if(mode==='success'){
   assert.equal(result,true);assert.equal(env.activeRom,replacement);
   assert.deepEqual(events,['pause','save:A','free']);
  }else if(mode==='back'){
   assert.deepEqual(events,['pause','save:A','free','home']);
  }else{
   assert.equal(result,false);assert.equal(env.core,core);assert(!events.includes('free'));assert.notEqual(env.activeRom,replacement);
  }
 }
});

test('Pearl quick play and the Pix care link stop when the root departure guard refuses',async()=>{
 const {readFileSync}=await import('node:fs'),{runInNewContext}=await import('node:vm');
 const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 const slice=(a,b)=>app.slice(app.indexOf(a),app.indexOf(b));
 for(const failure of ['open','select']){
  let callback,launches=0,selects=0;
  const rom={id:'on:generated',model:'on'};
  const env={window:{addEventListener:(_kind,cb)=>callback=cb},KIDS_PLAY:false,MODELS:{on:{}},
   openWorkspace:async()=>failure!=='open',selectRom:async()=>{selects++;return failure!=='select';},
   launchDevice:async()=>launches++,resumeAudio(){},model:'on',activeRom:rom,$:()=>({hidden:false,disabled:false}),
   all:async()=>[rom],toast(){},updateStatus(){}};
  runInNewContext(slice("window.addEventListener('tama:pearl-open'","$('#backHome').onclick"),env);
  callback({detail:{device:'on',play:true},preventDefault(){}});
  await new Promise(setImmediate);
  assert.equal(launches,0);assert.equal(selects,failure==='select'?1:0);
 }
 let canLeave=false;const urls=[];
 const env={get:async()=>({id:'pix:generated',model:'pix'}),MODELS:{pix:{}},KIDS_PLAY:false,
  isPix:m=>m==='pix',leaveRootGame:async()=>canLeave,location:{assign:url=>urls.push(url)}};
 runInNewContext(slice('async function openDeviceId(deviceId)','async function notifyCare('),env);
 await env.openDeviceId('pix:generated');assert.deepEqual(urls,[]);
 canLeave=true;await env.openDeviceId('pix:generated');assert.equal(urls.length,1);assert.match(urls[0],/tests\/pix\//);
});
