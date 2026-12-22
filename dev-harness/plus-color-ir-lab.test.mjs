import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {exercisePlusColorIr,reviewPlusColorIr} from './plus-color-ir-lab.mjs';
const gpioWasm=new Uint8Array(readFileSync(new URL('./plus-color-gpio-generated-fixture.wasm',import.meta.url)));
const sha=b=>createHash('sha256').update(b).digest('hex');
const firmware=new Uint8Array(0x400000);new DataView(firmware.buffer).setUint32(0,0x00c00400,true);
const physicalTrace=Uint8Array.of(1,6,1,7);
const fixture={schema:'plus-color-ir-fixture-v1',model:'pluscolor',profile:'pluscolor-ccp1',medium:'gpio-ir',
 firmwareSha256:sha(firmware),traceSha256:sha(physicalTrace),sourceLabel:'generated only',revision:'generated',nativeMenu:'generated screen',nativeEntry:'generated item'};
const options={fixture,gpioWasm,firmware,physicalTrace};
test('actual pinned Plus Color GPIO timing does not confer a native IR stock pass',async()=>{
 const r=await reviewPlusColorIr(options);assert(r.timing&&r.gpioBit===5&&!r.guestVerified&&!r.unlocks);
 await assert.rejects(reviewPlusColorIr({...options,fixture:{...fixture,medium:'uart'}}),/GPIO IR/);
 await assert.rejects(reviewPlusColorIr({...options,firmware:new Uint8Array(0x800000)}),/raw 4 MiB/);
 await assert.rejects(reviewPlusColorIr({...options,gpioWasm:new Uint8Array(1)}),/pinned build/);
});
test('wrong physical capture, wrong checkpoint, wrong model and cancel do not reach the GPIO receive',async()=>{
 for(const mode of ['foreign','other-medium','wrong-checkpoint','cancel']){
  const receiver={},ctl=new AbortController();let disposed=[],writes=0;
  const run=exercisePlusColorIr({...options,receiver,signal:ctl.signal,capture:{...fixture,schema:'plus-color-native-gpio-ir-review-v1',
      medium:mode==='other-medium'?'pn512':fixture.medium},
    identify:()=>mode==='foreign'?{...fixture,model:'id'}:fixture,
    observe:()=>({menu:fixture.nativeMenu,entry:fixture.nativeEntry,count:0}),
    checkpoint:()=>{if(mode==='cancel')ctl.abort();return {bytes:Uint8Array.of(52,85,81,49)};},
    receive:()=>{writes++;},reopen:()=>{},rollback:()=>{},dispose:xs=>{disposed=xs;}});
  await assert.rejects(run);assert.equal(writes,0);assert(disposed.includes(receiver));
 }
});
