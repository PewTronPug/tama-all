import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {preparePixDeparture} from '../tests/pix/pix-navigation.mjs';
const source=readFileSync(process.env.PIX_RELAUNCH_SOURCE||new URL('../tests/pix/app.js',import.meta.url),'utf8');
const launch=source.slice(source.indexOf('async function launchDevice('),source.indexOf("$('#launch').onclick",source.indexOf('async function launchDevice(')));
function fixture({model='pix',save=async()=>true,protectedPreview=false,saveRow}={}){
  const calls=[],previous={};
  const env={preparePixDeparture,model,pixClockAllowed:()=>true,document:{hidden:false},KIDS_PLAY:false,location:{href:'https://example.test/'},MODELS:{pix:{},pixparty:{}},
    $:()=>({hidden:false}),isPix:()=>true,resumeAudio(){},renderPixRtcPause(){},setLoading(){},hideLoading(){},
    console:{error(){},warn(){}},toast:x=>calls.push(x),saveState:async()=>{calls.push('save');return save();},
    getSave:async()=>{calls.push('read-next');if(saveRow)return saveRow;throw Error('generated test terminates before boot');}};
  const run=new Function(...Object.keys(env),'previous','protectedPreview','calls',`
  let activeRom={id:model+':generated',model,hash:'generated',rom:new ArrayBuffer(1)},core=previous,running=true;
  let launchPending=false,pixDeparturePending=false,rtcChangePending=false,pixVisibilityEpoch=1,protectCheckpoint=protectedPreview,pixHiddenGap=null;
  const pausePixForCheckpoint=()=>{calls.push('pause');running=false;};
  ${launch}
  return {launchDevice,reselect:()=>{activeRom={...activeRom};},foreground:()=>{pixHiddenGap={session:core,rom:activeRom,slot:activeRom.id,hash:activeRom.hash,model,visit:pixVisibilityEpoch};return pixHiddenGap;},session:()=>core};`)(...Object.values(env),previous,protectedPreview,calls);
  return {...run,calls,previous};
}
test('failed previous checkpoint blocks normal, fresh and recovery boot before reading the next save',async()=>{
 for(const [model,option] of [['pix',{}],['pixparty',{fresh:true}],['pix',{recover:true}]]){
  for(const save of [async()=>false,async()=>{throw Error('generated rejection');}]){
   const f=fixture({model,save}); await f.launchDevice(option);
   assert.deepEqual(f.calls.slice(0,2),['pause','save']);assert(!f.calls.includes('read-next'));assert.equal(f.session(),f.previous);
  }
 }
});
test('acknowledged fresh preserves old save; protected preview and foreground use separate paths',async()=>{
 const f=fixture({model:'pixparty'});await f.launchDevice({fresh:true});assert.deepEqual(f.calls.slice(0,3),['pause','save','read-next']);
 const p=fixture({protectedPreview:true});await p.launchDevice({});assert.equal(p.calls[0],'read-next');
 const v=fixture();await v.launchDevice({foreground:v.foreground()});assert.equal(v.calls[0],'read-next');
});
test('same-ID selection replacement during checkpoint aborts next boot',async()=>{
 let release; const wait=new Promise(r=>release=r),f=fixture({save:()=>wait});
 const launch=f.launchDevice({});f.reselect();release(true);await launch;
 assert(!f.calls.includes('read-next'));assert.equal(f.session(),f.previous);
});

test('foreground launch rejects a newer foreign revision before planning or replacing core',async()=>{
 const f=fixture({saveRow:{id:'pix:generated',pixStorageRevision:'peer-current',pixClockThrough:2}});
 const gap=f.foreground();gap.captured={revision:'own-capture',through:1};
 await f.launchDevice({foreground:gap});
 assert.equal(gap.externalSave,true);assert.deepEqual(f.calls,['read-next']);assert.equal(f.session(),f.previous);
});
