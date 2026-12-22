import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const stockPaths=['../app.js','../tests/pix/app.js'];
const setup=(relative,{kid=false,locked=false,model='pix',romModel=model}={})=>{
 const text=readFileSync(new URL(relative,import.meta.url),'utf8');
 const source=text.slice(text.indexOf('const saveImportLocked='),text.indexOf('function download('));
 const count={picker:0,read:0,lookup:0,writes:0,restore:0},notes=[];
 const fileInput={value:'staged',click(){count.picker++;},files:[{async arrayBuffer(){count.read++;return new ArrayBuffer(2);}}]};
 const nodes={'#saveFile':fileInput};
 const env={
  $:key=>nodes[key]??=({hidden:false}),ArrayBuffer,Uint8Array,Promise,
  window:{TamaKidsRoute:{locked,play:kid?{id:model,model}:null,redirect:false}},
  KIDS_PLAY:kid?{id:model,model}:null,
  model,activeRom:{id:'selected',model:romModel,hash:'generated',name:'Generated',rom:new ArrayBuffer(4)},
  pixWriteQuarantine:null,pixWriteEpoch:0,core:{async restore(){count.restore++;}},db:Promise.resolve({}),launchPending:false,rootDeparturePending:false,companionPointsOwner:null,
  MODELS:{paradise:{},pix:{},pixparty:{},smart:{},ps:{}},supportsNativeCheckpointImport:m=>m==='ps',
  rtcChangePending:false,labNavigationPending:false,companionPointsBusy:false,meetsEditPending:false,protectCheckpoint:false,recoveryPreview:false,
  classicClockModel:()=>false,isPix:value=>value==='pix'||value==='pixparty',getSave:async()=>{count.lookup++;return null;},
  reviewNativeCheckpointImport:async({rom,load})=>{await load(rom);return {commit:async()=>{count.writes++;}};},
  put:async()=>{count.writes++;},toast:msg=>notes.push(msg),
 };
 runInNewContext(source,env);
 return {nodes,count,notes,env};
};
for(const path of stockPaths){
 for(const setting of [{kid:true},{locked:true}]){
  test(path+(setting.kid?' child ticket':' pending parent lock')+' rejects hidden import before file read',async()=>{
   const {nodes,count,notes}=setup(path,{...setting,model:path.includes('tests/pix')?'pixparty':'pix'});
   nodes['#importSave'].onclick();
   await nodes['#saveFile'].onchange({target:nodes['#saveFile']});
   assert.deepEqual(count,{picker:0,read:0,lookup:0,writes:0,restore:0});
   assert.equal(nodes['#saveFile'].value,'');assert.match(notes.at(-1),/Regular Mode/);
  });
 }
}
test('root unsupported/mismatched adult routes cannot hit a generic direct restore or put',async()=>{
 for(const [model,romModel] of [['pix','pix'],['smart','smart'],['unknown','unknown'],['paradise','pix']]){
  const {nodes,count,notes}=setup('../app.js',{model,romModel});
  nodes['#importSave'].onclick();
  await nodes['#saveFile'].onchange({target:nodes['#saveFile']});
  assert.deepEqual(count,{picker:0,read:0,lookup:0,writes:0,restore:0});
  assert.match(notes.at(-1),/matching|not supported/i);
 }
});

test('an adult import already reading a file stops when the parent lock redirects that tab',async()=>{
 for(const path of stockPaths){
  const {nodes,count,notes,env}=setup(path,{model:path.includes('tests/pix')?'pix':'ps'});
  let release,started;
  const fileStarted=new Promise(resolve=>{started=resolve;});
  nodes['#saveFile'].files[0].arrayBuffer=()=>new Promise(resolve=>{
   count.read++;release=()=>resolve(new ArrayBuffer(2));started();
  });
  const pending=nodes['#saveFile'].onchange({target:nodes['#saveFile']});
  await Promise.race([fileStarted,pending]);
  assert.equal(typeof release,'function',JSON.stringify(notes));
  env.window.TamaKidsRoute.redirect=true;
  release();await pending;
  assert.equal(count.read,1);assert.equal(count.lookup,1);assert.equal(count.restore,0);assert.equal(count.writes,0);
  assert.match(notes.at(-1),/changed/i);
 }
});
