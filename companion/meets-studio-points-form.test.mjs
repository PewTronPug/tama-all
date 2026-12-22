import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {getMeetsAccount,commitMeetsPoints} from '../meets-points.mjs';
const app=await readFile(new URL('../app.js',import.meta.url),'utf8');
const source=app.slice(app.indexOf("$('#meetsPointsForm').addEventListener"),app.indexOf('async function installMeets('));
function setup({allowed=true,results=[true,true]}={}){
 const mem=new WebAssembly.Memory({initial:132}),core={care_profile:()=>0xf800c000};
 const api={memory:mem,meets_flash_base:()=>0x40000,meets_sram_base:()=>0x100};
 new Uint8Array(mem.buffer)[0xc100]=1;new Uint8Array(mem.buffer)[0x83e000]=1;
 const account=getMeetsAccount(core,api);account.set(100,99);
 const rom={id:'generated',hash:'ab'.repeat(32),model:'on'},token={seen:{storageRevision:1}};
 const status={textContent:''},button={disabled:false},form={addEventListener(type,f){this.submit=f;},querySelector:()=>button};
 const elements={'#meetsPointsForm':form,'#meetsPointsStatus':status,'#meetsPointsAmount':{valueAsNumber:25}};
 const trace=[],backups=[];
 const ctx=vm.createContext({$:s=>elements[s],core,activeRom:rom,model:'on',running:false,launchPending:false,rootDeparturePending:false,protectCheckpoint:false,recoveryPreview:false,rtcChangePending:false,KIDS_PLAY:false,
  supportedOnEdition:()=>allowed,wasm:{pixCameraExports:()=>api},getMeetsAccount,commitMeetsPoints,Uint8Array,
  meetsSessions:new WeakMap([[core,token]]),
  saveState:async()=>{trace.push([account.read(),account.flashPoints()]);const r=results.shift();if(r===true)token.seen={storageRevision:token.seen.storageRevision+1};return r;},
  getSave:async()=>({id:rom.id,model:rom.model,romHash:rom.hash,storageRevision:token.seen.storageRevision}),put:async(...args)=>backups.push(args)});
 vm.runInContext(source,ctx);
 return {ctx,status,trace,backups,account,submit:()=>form.submit({preventDefault(){},currentTarget:form})};
}
test('actual Meets Studio points form never reports success after an unconfirmed save',async()=>{
 // Generated account memory and mocked persistence only: a real guest must independently accept and reload.
 const f=setup({results:[true,false]});await f.submit();
 assert.match(f.status.textContent,/checkpoint did not finish/);
 assert.deepEqual(f.trace,[[100,99],[125,125]]);
 assert.equal(f.backups.length,1);
 assert.deepEqual([f.account.read(),f.account.flashPoints()],[100,99]);
});
test('actual Meets Studio points form shares approved-edition and paused-pet gates with Companion',async()=>{
 const f=setup();await f.submit();
 assert.match(f.status.textContent,/Added 25 points/);
 assert.deepEqual(f.trace,[[100,99],[125,125]]);
 assert.equal(f.backups.length,1);
 const bad=setup({allowed:false});await bad.submit();
 assert.match(bad.status.textContent,/Fairy and Magic/);assert.deepEqual(bad.trace,[]);
 const moving=setup();moving.ctx.running=true;await moving.submit();
 assert.match(moving.status.textContent,/Pause/);assert.deepEqual(moving.trace,[]);
});
