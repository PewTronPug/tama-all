import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createNormalColorCore,normalizePlusColorRom} from '../color-normal-runtime.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
test('exact shelf WASM separates Plus acquisition normalization from native 8MiB iD',async()=>{
 const wasm=await readFile(new URL('../normal-color/color-core.wasm',import.meta.url));
 assert.equal(sha(wasm),'bd99a799e84153f5589c63892b9657226664823e7ec6e4b32d697681ade31df8');
 const module=await WebAssembly.compile(wasm);
 assert.deepEqual(WebAssembly.Module.exports(module).filter(({name})=>/(?:wire|gpio|ir_|spi|nfc|pn512)/i.test(name)),[]);
 const four=new Uint8Array(0x400000);four.fill(0xff);
 new DataView(four.buffer).setUint32(0,0x00c00200,true);
 const mirror=new Uint8Array(0x800000);mirror.set(four);mirror.set(four,0x400000);
 const trim=mirror.subarray(0,0x7f0000);
 assert.equal(new Set([four,trim,mirror].map(sha)).size,3);
 for(const input of [four,trim,mirror]){
   const normalized=normalizePlusColorRom(input);
   assert.equal(normalized.length,0x400000);assert.equal(sha(normalized),sha(four));
   const core=await createNormalColorCore('pluscolor',input,{module});
   try{assert.equal(core.execution_cycles(),0);}finally{core.free();}
 }
 // Same normalized bank must still have distinct selected-image save identity.
 const legacyHeader=JSON.stringify({version:1,core:'Tama',rom:Array.from(Buffer.from(sha(four),'hex'))}).slice(0,-1);
 const legacy=new TextEncoder().encode(legacyHeader+',"payload":['+Array.from(four.subarray(0,4)).join(',')+','+'0,'.repeat(four.length)+'0,0,0,0]}');
 const raw=await createNormalColorCore('pluscolor',four,{module});
 try{raw.restore(legacy);assert.equal(raw.restoredLegacy(),true);assert.equal(raw.execution_cycles(),0);}finally{raw.free();}
 for(const input of [trim,mirror]){const other=await createNormalColorCore('pluscolor',input,{module});try{assert.throws(()=>other.restore(legacy),/does not match/);}finally{other.free();}}
 const id8=new Uint8Array(0x800000);
 new DataView(id8.buffer).setUint32(0x400000,0x02000200,true);
 const id=await createNormalColorCore('id',id8,{module});
 try{assert.equal(id.execution_cycles(),0);}finally{id.free();}
 await assert.rejects(createNormalColorCore('id',mirror,{module}),/could not boot/);
 await assert.rejects(createNormalColorCore('id',four,{module}),/Wrong firmware size/);
 await assert.rejects(createNormalColorCore('pluscolor',id8,{module}),/not an exact mirror/);
});
