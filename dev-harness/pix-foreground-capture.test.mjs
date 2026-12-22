import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const file=readFileSync(process.env.PIX_FOREGROUND_SOURCE||new URL('../tests/pix/app.js',import.meta.url),'utf8');
const from=file.indexOf("document.addEventListener('visibilitychange', () => {\n  const visit=++pixVisibilityEpoch;");
const body=file.slice(from,file.indexOf("const TOUR_KEY",from));
const flush=()=>new Promise(r=>setImmediate(r));
const valid={revision:'11111111-1111-4111-8111-111111111111',through:1234};
function scenario(value,model='pix'){
  let onChange;const doc={hidden:true,addEventListener:(_,fn)=>onChange=fn};
  const calls=[];
  const env={model,document:doc,turnOffPixFast(){},releaseAllButtons(){},clearPixTouch(){},pixClockAllowed:()=>true,isPix:()=>true,refreshShelf(){},saveState:()=>Promise.resolve(value),
    launchDevice:async({foreground})=>calls.push(foreground.captured),$:()=>({})};
  const vm=new Function(...Object.keys(env),'calls',`let pixVisibilityEpoch=0,pixWriteEpoch=0,pixWriteQuarantine=null,pixHiddenGap=null,running=true,protectCheckpoint=false,launchPending=false,last=0,emulationSpeed=1;
  let activeRom={id:model+':test',hash:'generated',model};const core={isPixWorker:true,setActive:v=>calls.push(v)};const pausePixForCheckpoint=()=>{pixHiddenGap=null;running=false;calls.push('quarantined');};
  ${body}return {reselect:()=>{activeRom={...activeRom};}};`)(...Object.values(env),calls);
  return {calls,vm,hide:()=>{doc.hidden=true;onChange();},show:()=>{doc.hidden=false;onChange();}};
}
test('false, undefined, reject and malformed ACKs resume only the prior in-memory Pix worker',async()=>{
 for(const model of ['pix','pixparty'])for(const value of [false,undefined,true,{revision:'untyped',through:1},{...valid,through:null}]){
  const r=scenario(value,model);r.hide();r.show();await flush();assert.deepEqual(r.calls,[false,'quarantined']);
 }
 const r=scenario(Promise.reject(Error('generated')));r.hide();r.show();await flush();assert.deepEqual(r.calls,[false,'quarantined']);
});
test('typed ACK forwards the exact captured revision and clock anchor',async()=>{
 const r=scenario(valid,'pixparty');r.hide();r.show();await flush();assert.deepEqual(r.calls,[false,valid,true]);
});
test('same-ID reselect and re-hide suppress stale completion',async()=>{
 for(const changed of ['selection','epoch']){
  let resolve;const pending=new Promise(r=>resolve=r),r=scenario(pending);
  r.hide();r.show();if(changed==='selection')r.vm.reselect();else r.hide();
  resolve(valid);await flush();assert.deepEqual(r.calls,changed==='selection'?[false]:[false,false]);
 }
});
test('periodic save waits for its own gap; explicit pagehide still saves',()=>{
 const interval=file.match(/autoSave=setInterval\(\(\)=>\{([\s\S]*?)\},15000\)/)[1];
 const core={},saved=[];
 const fire=(pixHiddenGap)=>new Function('core','pixHiddenGap','saveState',interval)(core,pixHiddenGap,x=>{saved.push(x);return Promise.resolve();});
 fire({session:core});assert.deepEqual(saved,[]);
 fire(null);fire({session:{}});assert.deepEqual(saved,[false,false]);

});

test('BFCache pagehide does not supersede an owned gap; true close and nonowned gaps still save',()=>{
 const source=file.slice(file.lastIndexOf("window.addEventListener('pagehide'",from),from);
 const core={setActive(){}},activeRom={id:'test',hash:'generated'},model='pix',saves=[];
 const fire=(pixHiddenGap,persisted)=>{
   let onHide;
   const env={window:{addEventListener:(_,fn)=>onHide=fn},core,activeRom,model,pixHiddenGap,
     turnOffPixFast(){},stopParadiseVoices(){},emulationSpeed:1,saveState:x=>{saves.push(x);return Promise.resolve();}};
   new Function(...Object.keys(env),source)(...Object.values(env));
   onHide({persisted});
 };
 const gap={session:core,rom:activeRom,slot:activeRom.id,hash:activeRom.hash,model};
 fire(gap,true);assert.deepEqual(saves,[]);
 fire(gap,false);fire(null,true);fire({...gap,rom:{...activeRom}},true);
 assert.deepEqual(saves,[false,false,false]);
});
