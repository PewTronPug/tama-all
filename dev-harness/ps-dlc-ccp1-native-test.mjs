import assert from 'node:assert/strict';
import {createNormalColorCore} from '../color-normal-runtime.mjs';
import {restoreAndReplay} from '../color-normal-replay.mjs';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {planGeneratedPsCcp1} from './ps-ccp1-generated-planner.mjs';
import {resolve} from 'node:path';
const work=process.argv[2], read=name=>readFileSync(resolve(work,name));
const sha=bytes=>createHash('sha256').update(bytes).digest();
const at=0x5a0000, rom=Buffer.alloc(0x800000,0xff);
rom.writeUInt32LE(0x02000200,0x400000);
const digest=sha(rom),record=read('record'),placed=read('placed');
const expected=Buffer.from(rom);record.copy(expected,at);
assert.deepEqual(placed,expected,'upstream changed only the generated record span');
const deltaCount=placed.reduce((n,b,i)=>n+(b!==rom[i]),0);
assert.equal(deltaCount,record.length);
const coreBytes=readFileSync('normal-color/color-core.wasm');
assert.equal(sha(coreBytes).toString('hex'),'bd99a799e84153f5589c63892b9657226664823e7ec6e4b32d697681ade31df8');
const source=await WebAssembly.compile(coreBytes), probe=await WebAssembly.compile(read('probe.wasm'));
const view=x=>Buffer.from(x.memory.buffer);
const boot=async (module,edition=13,input=rom)=>{
 const x=(await WebAssembly.instantiate(module,{})).exports;x._initialize();
 view(x).set(input,x.color_rom());view(x).set(sha(input),x.color_digest());
 assert.equal(x.color_open(edition,input.length),1);
 return x;
};
const capture=x=>{
 const n=x.color_save();
 assert(n>0);assert.equal(x.color_cycles(),0n);assert.equal(x.color_clock(),1700000000);
 return Buffer.from(view(x).subarray(x.color_blob(),x.color_blob()+n));
};
const restore=(x,state)=>{
 view(x).set(state,x.color_blob());
 return x.color_restore(state.length);
};
const x=await boot(probe);x.fixture_rtc();
const baseline=capture(x),baselineDigest=sha(baseline);
assert.equal(baseline.length,98128);
assert.equal(baseline.readUInt32LE(20),0);
view(x).set(placed.subarray(at,at+record.length),x.fixture_input());
assert.equal(x.fixture_apply(),1);
assert.equal(x.fixture_apply(),0,'refuse overwriting the now occupied slot');
const changed=capture(x),section=60+98064;
assert.equal(changed.length,baseline.length+8196);
assert.equal(changed.readUInt32LE(20),1);
assert.equal(changed.readUInt32LE(24),0);
assert.equal(changed.readUInt32LE(section),at);
assert.deepEqual(changed.subarray(section+4,section+4+8192),placed.subarray(at,at+8192));
assert.deepEqual(baseline.subarray(28,60),digest);
assert.deepEqual(changed.subarray(28,60),digest);
assert.deepEqual(changed.subarray(60,section),baseline.subarray(60,section),'CPU/RTC state untouched');
assert.deepEqual(view(x).subarray(x.color_rom(),x.color_rom()+rom.length),rom,'probe kept immutable original ROM');
const planned=await planGeneratedPsCcp1({baseline,rom,record});
assert.deepEqual(Buffer.from(planned),changed,'JS generated planner equals actual native C golden byte-for-byte');
// Only this script's disposable temporary directory retains generated fixtures.
writeFileSync(resolve(work,'baseline.generated'),baseline);
writeFileSync(resolve(work,'changed.generated'),changed);
const y=await boot(source);
assert.equal(restore(y,planned),1);
assert.deepEqual(capture(y),changed);
// Reproduce raw native behavior, then test the shipped JS wrapper guard. The
// repeated raw restore can return success yet retain the omitted flash sector.
assert.equal(restore(y,baseline),1);
assert.deepEqual(capture(y),changed);
const guarded=await createNormalColorCore('ps',new Uint8Array(rom),{module:source});
guarded.restore(new Uint8Array(changed));
assert.throws(()=>guarded.restore(new Uint8Array(baseline)),/fresh Color game instance/);
assert.deepEqual(Buffer.from(guarded.capture()),changed);guarded.free();
const freshGuard=await createNormalColorCore('ps',new Uint8Array(rom),{module:source});
freshGuard.restore(new Uint8Array(baseline));assert.deepEqual(Buffer.from(freshGuard.capture()),baseline);freshGuard.free();
// Rollback is a fresh instance: native restore applies changed sectors, and
// must not be assumed to erase sectors absent from the snapshot on a dirty core.
const rolledBack=await boot(source);
assert.equal(restore(rolledBack,baseline),1);
assert.deepEqual(capture(rolledBack),baseline);
assert.deepEqual(sha(capture(rolledBack)),baselineDigest);
const corrupt=Buffer.from(changed);corrupt[corrupt.length-1]^=1;
assert.equal(restore(await boot(source),corrupt),0);
const failedGuard=await createNormalColorCore('ps',new Uint8Array(rom),{module:source});
assert.throws(()=>failedGuard.restore(new Uint8Array(corrupt)),/rejected/);
assert.throws(()=>failedGuard.restore(new Uint8Array(baseline)),/fresh Color game instance/);failedGuard.free();
assert.equal(restore(await boot(source,12),changed),0);
// Exercise the existing normal Color RTC journal adoption/fallback without
// running even one instruction of the generated erased image. A completed
// journal checkpoint is already at target; a corrupt one cancels before tick.
let opened=0,committed=0,dropped=0;
const openFresh=()=>{opened++;return createNormalColorCore('ps',new Uint8Array(rom),{module:source});};
const base={rev:'generated-base',stamp:0,bytes:new Uint8Array(baseline)};
const progress={base:base.rev,stamp:100,rev:'generated-progress',bytes:new Uint8Array(changed)};
const result=await restoreAndReplay({open:openFresh,store:{getProgress:async()=>progress,put:async(key,seen,end,state)=>{
 assert.equal(seen,base);assert.equal(end,100);assert.deepEqual(Buffer.from(state),changed);committed++;return {rev:'new'};}},base,key:'generated',end:100});
assert.equal(opened,1);assert.equal(committed,1);assert.equal(result.core.execution_cycles(),0);result.core.free();
opened=0;committed=0;
await assert.rejects(restoreAndReplay({open:openFresh,store:{getProgress:async()=>({...progress,bytes:new Uint8Array(corrupt)}),
 dropProgress:async()=>{dropped++;return true;},put:async()=>{committed++;return false;}},base,key:'generated',end:100,live:()=>false}),/interrupted/);
assert.equal(opened,2);assert.equal(dropped,1);assert.equal(committed,0);
const different=Buffer.from(rom);different[0x100]^=1;
assert.equal(restore(await boot(source,13,different),changed),0);
console.log('SYNTHETIC TEST ONLY: P\'s upstream exact '+deltaCount+'-byte delta, one CCP1 sector, shipped exact recapture and fresh rollback; raw stale-sector bug reproduced; single-attempt wrapper guard, RTC journal adoption/fresh fallback and CRC/edition/ROM mismatch rejected; cycles=0. Baseline '+baselineDigest.toString('hex')+'. No guest acceptance or unlock.');
