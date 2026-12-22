import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {findMeetsContent,planMeetsInstall,parseMeetsRecord,makeMeetsWallpaper} from '../meets-content.mjs';
const app=await readFile(new URL('../app.js',import.meta.url),'utf8');
const source=app.slice(app.indexOf('async function installMeets('),app.indexOf('// Restore a durable pre-edit checkpoint only'));
function fixture({allowed=true,saveResults=[true,true]}={}){
 const memory=new WebAssembly.Memory({initial:132});
 const core={care_profile:()=>0xf800c000},api={memory,meets_flash_base:()=>0x40000,meets_sram_base:()=>0x100};
 const flash=new Uint8Array(memory.buffer,0x40000,0x800000),state=new Uint8Array(memory.buffer,0xc100,0x80);
 flash.fill(255);flash[0x7fe000]=1;state[0]=1;flash[0x7fe070]=state[0x70]=7;
 const rom={id:'generated-on',model:'on',hash:'ab'.repeat(32)},token={seen:{storageRevision:0}};
 const frames=[],backup=[];const digest=()=>[flash[0x6d0000],flash[0x7fe070],state[0x70]];
 const ctx=vm.createContext({core,activeRom:rom,model:'on',running:false,launchPending:false,protectCheckpoint:false,recoveryPreview:false,rtcChangePending:false,
  KIDS_PLAY:false,meetsEditPending:false,companionPointsBusy:false,companionPointsOwner:null,meetsSessions:new WeakMap([[core,token]]),
  supportedOnEdition:()=>allowed,editableMeets:()=>core,wasm:{pixCameraExports:()=>api},findMeetsContent,planMeetsInstall,parseMeetsRecord,
  saveState:async()=>{frames.push(digest());const result=saveResults.shift();if(result===true)token.seen={storageRevision:token.seen.storageRevision+1};return result;},
  getSave:async()=>({id:rom.id,model:'on',romHash:rom.hash,storageRevision:token.seen.storageRevision}),put:async(...a)=>backup.push(a),
  Uint8Array,Symbol});
 vm.runInContext(source+'\nglobalThis.install=installMeets;',ctx);
 const record=makeMeetsWallpaper(new Uint8Array(128*128*4).fill(255),'Fixture');
 return {ctx,record,frames,backup,digest,token,flash};
}
test('Meets Studio existing wallpaper install rejects unconfirmed durable write and rolls back guest fields',async()=>{
 // Generated memory and mocked save acknowledgement, not stock firmware or in-game receipt.
 const f=fixture({saveResults:[true,false]});
 await assert.rejects(f.ctx.install(f.record,1),/checkpoint did not finish/);
 assert.deepEqual(f.frames,[[255,7,7],[84,0,0]]);
 assert.deepEqual(f.digest(),[255,7,7]);
 assert.equal(f.backup.length,1);
 assert.equal(f.ctx.companionPointsOwner,null);
});
test('Meets Studio approved paused slot saves a pre-change checkpoint before applying existing writer',async()=>{
 const f=fixture();
 await f.ctx.install(f.record,1);
 assert.deepEqual(f.frames,[[255,7,7],[84,0,0]]);
 assert.deepEqual(f.digest(),[84,0,0]);
 assert.equal(f.backup.length,1);
 assert.equal(f.ctx.companionPointsOwner,null);
 const denied=fixture({allowed:false});
 await assert.rejects(denied.ctx.install(denied.record,1),/Fairy and Magic/);
 assert.deepEqual(denied.digest(),[255,7,7]);
 assert.equal(denied.frames.length,0);
 const moving=fixture();moving.ctx.running=true;
 await assert.rejects(moving.ctx.install(moving.record,1),/Pause/);
 assert.deepEqual(moving.digest(),[255,7,7]);
});
test('Meets Studio never mutates the guest when the pre-change checkpoint fails or changes owner',async()=>{
 const failed=fixture({saveResults:[false]});
 await assert.rejects(failed.ctx.install(failed.record,1),/pre-change game checkpoint/);
 assert.deepEqual(failed.digest(),[255,7,7]);
 assert.equal(failed.backup.length,0);
 const stale=fixture();stale.ctx.put=async()=>{stale.ctx.activeRom={id:'other'};};
 await assert.rejects(stale.ctx.install(stale.record,1),/active pet changed/);
 assert.deepEqual(stale.digest(),[255,7,7]);
 assert.equal(stale.ctx.companionPointsOwner,null);
});

test('Meets writer owns the selected content before saving its pre-change checkpoint',async()=>{
 const f=fixture(),original=new Uint8Array(f.record.bytes);
 const replacement=makeMeetsWallpaper(new Uint8Array(128*128*4).fill(127),'Other');
 const p=f.ctx.install(f.record,1);
 f.record.bytes.set(replacement.bytes);
 await p;
 assert.deepEqual(f.flash.slice(0x6d0000,0x6d0000+original.length),original);
});
