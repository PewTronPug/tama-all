import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {proveGeneratedParadiseTcp as lab,proveGeneratedParadiseGiftTcp as gift} from './paradise-tcp-native.mjs';
import {generatedTcpChunk,crc16Arc,generatedTcpCommand} from './paradise-tcp-reference.mjs';
const root=process.env.PARADISE_FULL_CANDIDATE&&resolve(process.env.PARADISE_FULL_CANDIDATE);
const files=async program=>({js:await readFile(root+'/pocketpet_wasm.js'),wasm:await readFile(root+'/normalized.wasm'),program:await readFile(new URL(program,import.meta.url))});
test('CRC-16 ARC and synthetic full-length TCP framing, no arbitrary stock secret',async()=>{
 assert.equal(crc16Arc(new TextEncoder().encode('123456789')),0xbb3d);
 const p=await generatedTcpChunk({nonce:1,type:3,payload:new Uint8Array(4096)});assert.equal(p.length,4112);
 assert.equal(new TextDecoder().decode(generatedTcpCommand(4096)),'PKT 4096\r\n');
 await assert.rejects(generatedTcpChunk({nonce:1,type:3,payload:new Uint8Array(4097)}),/only/);
});
for(const fault of ['none','crc-retry','sequence-retry','session-retry','cancel-partial','cancel-reviewed'])test('generated native Paradise Lab-type TCP '+fault,{skip:!root},async()=>{
 const r=await lab({...await files('./paradise-tcp-generated-cpu.bin'),fault});
 assert(r.rollbackExact&&!r.stockVerified&&!r.unlocks);
 if(fault.startsWith('cancel')){assert(r.flashUnchanged);return;}
 assert(r.actualNativeValidated&&r.actualNativeSha256&&r.zeroFlashBeforeB&&r.displacedRetained);
 assert.equal(r.actualNativeCrc16,3189);assert.equal(r.nativeProgrammedBytes,36);
 assert.equal(r.nativeReadbackSha256,'17ecd9ded177883157661bedf68e4dfc94ec5967a0606a3c42320c0d6cd2dc2e');
 if(fault==='sequence-retry'){assert.equal(r.nativeEnq,1);assert(r.nativeAck.includes('ENQ 0'));}
 if(['crc-retry','session-retry'].includes(fault)){assert.equal(r.nativeNak,1);assert(r.nativeAck.includes('NAK'));}
 if(fault==='none'){assert.equal(r.actualNativeUartBytes,85);assert.equal(r.terminalCycles,'148816');assert.equal(r.terminalPC,236);}
});
for(const fault of ['none','session-retry','wrong-echo','cancel-before-b'])test('generated native Paradise Gift TCP '+fault,{skip:!root},async()=>{
 const r=await gift({...await files('./paradise-tcp-gift-generated-cpu.bin'),fault});
 assert(r.flashUnchanged&&r.rollbackExact&&!r.stockVerified&&!r.unlocks);
 if(['wrong-echo','cancel-before-b'].includes(fault))return;
 assert(r.actualNativeSha256BothDirections&&r.actualNativeCrc16BothDirections&&r.displacedRetained);
 assert.equal(r.peerItemDiagnostic,123);assert.equal(r.localItemDiagnostic,456);
 assert.equal(r.peerCapabilities,2);assert.equal(r.localCapabilities,2);assert(r.nativeOps.includes('ECHO REP')&&r.nativeOps.includes('actual native encrypted item'));
 if(fault==='none'){assert.equal(r.actualGuestRxBytes,107);assert.equal(r.actualGuestTxBytes,92);assert.equal(r.terminalCycles,'312019');assert.equal(r.terminalPC,488);}
 else assert.equal(r.nativeNak,1);
});
test('fixed independent native programs reject peer/unknown firmware and invalid model',{skip:!root},async()=>{
 const x=await files('./paradise-tcp-generated-cpu.bin'),y=await files('./paradise-tcp-gift-generated-cpu.bin');
 await assert.rejects(gift(x),/program only/);await assert.rejects(lab(y),/program only/);await assert.rejects(lab({...x,model:'neon'}),/only/);
});

import {generatedParadiseTcpColdFixture as makeCold,verifyGeneratedParadiseTcpCold as verifyCold} from './paradise-tcp-native.mjs';
test('separate exact generated Lab/Gift native cold states, immutable input and corruption rejection',{skip:!root},async()=>{
 const l={...await files('./paradise-tcp-generated-cpu.bin'),profile:'generated-lab-tcp'},g={...await files('./paradise-tcp-gift-generated-cpu.bin'),profile:'generated-gift-tcp'};
 const ls=await makeCold(l),gs=await makeCold(g);
 for(const [input,saved,other] of [[l,ls,gs],[g,gs,ls]]){
  const clone=structuredClone(saved),pending=verifyCold({...input,saved:clone});clone.baseline.fill(42);clone.displaced.fill(42);
  const r=await pending;assert(r.coldBaseline&&r.coldDisplaced&&!r.stockVerified&&!r.unlocks);
  await assert.rejects(verifyCold({...input,saved:other}),/oracle mismatch/);
  const dirty=structuredClone(saved);dirty.displaced[dirty.displaced.length-1]^=1;await assert.rejects(verifyCold({...input,saved:dirty}),/oracle mismatch/);
 }
});
