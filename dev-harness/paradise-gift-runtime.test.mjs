import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {openPinnedGiftRuntime,smokePinnedGiftRuntime} from './paradise-gift-runtime.mjs';

test('wrong runtime bytes cannot execute or compile',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'gift-identity-'));
 try{
  await writeFile(join(directory,'pocketpet_wasm.js'),"throw Error('must not execute');");
  await writeFile(join(directory,'pocketpet_wasm_bg.wasm'),Uint8Array.of(0));
  await assert.rejects(openPinnedGiftRuntime({directory}),/identity mismatch/);
 }finally{await rm(directory,{recursive:true,force:true});}
});
test('private exact Link Room ABI constructs and refuses unloaded attachment',{
 skip:!process.env.PARADISE_LINK_ROOM_DIST
},async()=>{
 const receipt=await smokePinnedGiftRuntime({directory:process.env.PARADISE_LINK_ROOM_DIST});
 assert.equal(receipt.abiVerified,true);assert.equal(receipt.loadedGuests,0);
 assert.equal(receipt.guestVerified,false);assert.equal(receipt.unlocks,false);
});
