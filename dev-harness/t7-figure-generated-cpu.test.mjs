import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {proveGeneratedTamaGoCpuFigure as prove} from './t7-figure-generated-cpu.mjs';
const binary=await readFile(new URL('./t7-figure-native-disposable.wasm',import.meta.url));
for(const figureType of [1,2,3])test('actual native Tama-Go 6502 figure type '+figureType+' ID/power/SPI and exact T7P1 rollback',async()=>{
 const r=await prove({binary,figureType});
 A.equal(r.figureType,figureType);A.equal(r.nativeBaselinePc,49178);A.equal(r.nativeTerminalPc,49537);A.equal(r.readBytes,24);
 A.deepEqual(r.nativeReadback,[figureType<<5,0,4,127,156,185,214,243,16,45,74,35,64,93,122,151,180,209,238,11,40,69,98,127,156,185,214,figureType<<5]);
 A(r.exactFreshRestore&&r.rollbackExact&&r.displacedRetained&&r.batteryUnchanged&&r.lcdExact&&!r.stockVerified&&!r.unlocks);
});
test('actual native Tama-Go pending FIFO/power cancellation refuses ejection and checkpoint, fresh rollback exact',async()=>{
 const r=await prove({binary,fault:'cancel'});A(r.refused&&r.rollbackExact&&!r.unlocks);
});
test('generated original Tama-Go figure CPU rejects other model, arbitrary firmware/media, invalid type and modified software',async()=>{
 await A.rejects(prove({binary,model:'friends'}),/Only fixed/);await A.rejects(prove({binary,figureType:4}),/Invalid fixed/);
 await A.rejects(prove({binary,firmware:Uint8Array.of(1)}),/Only fixed/);await A.rejects(prove({binary,media:Uint8Array.of(1)}),/Only fixed/);
 const bad=new Uint8Array(binary);bad[0]^=1;await A.rejects(prove({binary:bad}),/identity/);
});
