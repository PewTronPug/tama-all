import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {openColorIrDisposable} from './color-ir-browser-runtime.mjs';
const binary=new Uint8Array(readFileSync(new URL('./color-ir-native-disposable.wasm',import.meta.url)));
const firmware=new Uint8Array(0x800000);
new DataView(firmware.buffer).setUint32(0x400000,0x02000400,true);
const firmwareSha256=createHash('sha256').update(firmware).digest('hex');
for(const model of ['ps','idl']){
 test('actual isolated Color ABI binds '+model+' mode at native open',async()=>{
    const c=await openColorIrDisposable({binary,firmware,review:{model,firmwareSha256},disposableConsent:true});
    try{
      assert.equal(c.cycles(),0n);assert.equal(c.state(),'detached');
      assert(!c.attach(model==='ps'?{contextPointer:0x100}:{modeFlag:0x100}));
      assert(c.attach(model==='ps'?{modeFlag:0x100}:{contextPointer:0x100}));
      assert.equal(c.state(),'not-armed');const oversized=new Uint8Array(257);Object.defineProperty(oversized,'length',{value:1});assert.throws(()=>c.offer(oversized),/Bound input/);assert(!c.offer(Uint8Array.of(7)));assert.equal(c.take().length,0);
      assert.throws(()=>c.capture(),/checkpoint/);
      assert.throws(()=>c.restore(Uint8Array.of(1)),/fresh detached/);
      assert(c.detach());assert.equal(c.state(),'detached');assert(!c.guestVerified&&!c.unlocks);
    }finally{c.free();}
    assert.throws(()=>c.state(),/discarded/);
 });
}
test('reject a modified executable, incompatible scope and wrong firmware hash',async()=>{
 const options={binary,firmware,review:{model:'ps',firmwareSha256},disposableConsent:true};
 const changed=binary.slice();changed[changed.length-1]^=1;
 await assert.rejects(openColorIrDisposable({...options,binary:changed}),/identity mismatch/);
 await assert.rejects(openColorIrDisposable({...options,review:{...options.review,model:'id'}}),/Select/);
 await assert.rejects(openColorIrDisposable({...options,review:{...options.review,firmwareSha256:'0'.repeat(64)}}),/identity mismatch/);
});
