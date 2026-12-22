import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {preparePixDeparture} from '../tests/pix/pix-navigation.mjs';

const source=readFileSync(new URL('../tests/pix/app.js',import.meta.url),'utf8');
test('actual Pix and Party launch preflight refuses unacknowledged departure before loading any candidate',async()=>{
 const start=source.indexOf('async function launchDevice('),end=source.indexOf('    let head=isPix(launchModel)',start);
 assert(start>=0&&end>start);
 const prelude=source.slice(start,end)+'\n begin(); }catch(e){toast(e.message); }finally{launchPending=false;} }';
 for(const model of ['pix','pixparty'])for(const mode of ['false','undefined','reject','ack','stale','protected','foreground']){
  const previous={},selected={id:'A',hash:'generated',model,rom:new ArrayBuffer(1)},events=[];
  const gap={session:previous,rom:selected,slot:selected.id,hash:selected.hash,model,visit:1};let release,reject;
  const env={preparePixDeparture,model,activeRom:selected,core:previous,running:true,pixVisibilityEpoch:1,pixHiddenGap:gap,location:{href:'https://generated.invalid/'},URL,
   launchPending:false,pixDeparturePending:false,rtcChangePending:false,KIDS_PLAY:false,protectCheckpoint:mode==='protected',
   $:()=>({hidden:false}),MODELS:{[model]:{}},isPix:()=>true,setLoading(){},resumeAudio(){},renderPixRtcPause(){},
   pausePixForCheckpoint(){events.push('pause');env.running=false;},
   saveState:()=>new Promise((ok,bad)=>{events.push('save');release=ok;reject=bad;}),toast:m=>events.push(m),begin:()=>events.push('next')};
  runInNewContext(prelude,env);
  const result=env.launchDevice({fresh:mode!=='foreground',foreground:mode==='foreground'?gap:null});
  if(mode==='protected'||mode==='foreground'){await result;assert.deepEqual(events,['next']);continue;}
  assert.deepEqual(events,['pause','save']);assert.equal(env.core,previous);
  if(mode==='stale')env.activeRom={...selected};
  if(mode==='reject')reject(Error('generated failure'));else release(mode==='ack'||mode==='stale'?true:mode==='false'?false:undefined);
  await result;assert.equal(env.core,previous);
  assert.equal(events.includes('next'),mode==='ack',model+'/'+mode);
 }
});
