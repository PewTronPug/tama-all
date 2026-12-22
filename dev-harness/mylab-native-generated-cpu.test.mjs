import test from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {proveGeneratedNativeMyLabParadise as prove,restoreGeneratedMyLabCold as restoreCold} from './mylab-native-generated-cpu.mjs';
const dir=process.env.PARADISE_FULL_CANDIDATE,files=async()=>({js:await readFile(dir+'/pocketpet_wasm.js'),wasm:await readFile(dir+'/normalized.wasm'),labWasm:await readFile(new URL('./mylab-native-generated-cpu.wasm',import.meta.url))});
test('actual independent archived My Lab native panel CPU and exact full Paradise CPU UART exchange',{skip:!dir},async()=>{
 const r=await prove(await files());A(r.actualNativeMyLabSource&&r.actualNativeParadiseCandidate);A.deepEqual(r.nativePanelSizes,[[128,128],[160,128]]);
 A.equal(r.bytesEachDirection,24);A.deepEqual(r.received,[Array.from({length:24},(_,i)=>(0xa6-i*29)&255),Array.from({length:24},(_,i)=>(0x31+i*37)&255)]);
 A.deepEqual(r.nativeCycles,['62408','62400']);A.deepEqual(r.terminalPC,[520,520]);A.equal(r.steps,13);A.equal(r.maxNativeCycleSkew,8);
 A.deepEqual(r.labNativeCounters,[0,0,0,0,24,24,0,0,0]);A.equal(r.paradiseNativeConsumed,24);
 A(r.freshNativeExact&&r.rollbackExact&&r.displacedRetained&&!r.stockVerified&&!r.unlocks);
});
for(const fault of ['cancel','corrupt','truncate'])test('actual generated My Lab and Paradise distinct native UART negative '+fault,{skip:!dir},async()=>{
 const r=await prove({...await files(),fault});A(r.refused&&r.rollbackExact&&!r.stockVerified&&!r.unlocks);
 if(fault==='cancel')A.deepEqual(r.cycles,['9600','9600']);if(fault==='corrupt')A(r.nativeRamMismatch);if(fault==='truncate')A.equal(r.steps,90);
});
test('no caller firmware, keys, APPDATA, media, checkpoints or wrong native source candidate',{skip:!dir},async()=>{
 const input=await files();
 for(const extra of [{firmware:new Uint8Array(1)},{key:0},{appdata:new Uint8Array(1)},{checkpoint:new Uint8Array(1)}])await A.rejects(prove({...input,...extra}),/fixed generated/);
 const bad=new Uint8Array(input.labWasm);bad[10]^=1;await A.rejects(prove({...input,labWasm:bad}),/runtime pin/);
 const m=await WebAssembly.compile(input.labWasm);A.deepEqual(WebAssembly.Module.imports(m),[]);A(WebAssembly.Module.exports(m).every(x=>x.name==='memory'||x.name.startsWith('lab_native_')));
});
test('native My Lab rejects same-layout forged PRAM/SRAM/PC/counter checkpoints before restoring',async()=>{
 const {instance:{exports:e}}=await WebAssembly.instantiate(await readFile(new URL('./mylab-native-generated-cpu.wasm',import.meta.url)),{});
 const view=(p,n)=>new Uint8Array(e.memory.buffer,p,n),n=(A.equal(e.lab_native_open(),1),e.lab_native_save()),before=view(e.lab_native_buffer(),n).slice();
 for(const mutate of [s=>s.machine.pram[128]^=1,s=>s.machine.sram[0x4000]=23,s=>s.machine.regs.pc+=2,s=>s.offered=1,s=>s.machine.periph.display.vram[0]=1]){
  const s=JSON.parse(new TextDecoder().decode(before));mutate(s);const b=new TextEncoder().encode(JSON.stringify(s));
  A.equal(e.lab_native_reserve(b.length),1);view(e.lab_native_buffer(),b.length).set(b);A.equal(e.lab_native_restore(),0);
  A.equal(e.lab_native_save(),n);A.deepEqual(view(e.lab_native_buffer(),n),before);
 }
 A.equal(e.lab_native_reserve(n),1);view(e.lab_native_buffer(),n).set(before);A.equal(e.lab_native_restore(),1);
 A.equal(e.lab_native_save(),n);A.deepEqual(view(e.lab_native_buffer(),n),before);e.lab_native_close();
});
test('exact paired generated My Lab terminal/baseline cold fixtures accepted only by native replay oracle',{skip:!dir},async()=>{
 const input=await files(),r=await prove({...input,captureColdFixture:true});
 const t=await restoreCold({labWasm:input.labWasm,phase:'terminal',checkpoint:r.coldFixture.terminal}),
   b=await restoreCold({labWasm:input.labWasm,phase:'baseline',checkpoint:r.coldFixture.baseline});
 A.equal(t.checkpointSha256,'9b2bc5fd0a7d6bd11ab61104533f4ddd8f2c0ce12360da9e1252a21fd4b270fa');
 A.equal(b.checkpointSha256,'545189d0d8aed2df3ce8c73a7ba4f258f789c191ce91b7372990de788a3cc1ed');
 A(t.nativeExact&&b.nativeExact&&!t.stockVerified&&!t.unlocks);A.deepEqual(t.received,r.received[1]);A(b.received.every(x=>x===0));
 const bad=r.coldFixture.terminal.slice();bad[100]^=1;
 await A.rejects(restoreCold({labWasm:input.labWasm,phase:'terminal',checkpoint:bad}),/replay oracle mismatch/);
 await A.rejects(restoreCold({labWasm:input.labWasm,phase:'terminal',checkpoint:r.coldFixture.baseline}),/Wrong generated cold phase/);
});
