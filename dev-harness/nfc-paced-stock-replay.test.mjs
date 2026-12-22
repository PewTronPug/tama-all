import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
import {openDisposableNfcPane} from './nfc-pane-browser.mjs';import {openDisposablePacedNfcPane} from './nfc-pane-paced-stock.mjs';
import {parsePacedNfcCapture,inspectAuthorizedPacedNfcTrace} from './nfc-paced-stock-replay.mjs';import {runPacedConsumptionProbe,generatedPacedBaseline} from './nfc-paced-consumption-probe.mjs';
const read=name=>readFile(new URL(name,import.meta.url)),sha=b=>createHash('sha256').update(b).digest('hex'),enc=o=>new TextEncoder().encode(JSON.stringify(o)),blank='0'.repeat(64);
const firmware=new Uint8Array(0x800000);new DataView(firmware.buffer).setUint32(0x400000,0x02000200,true);const fwHash=sha(firmware);
const makeTrace=(model,format,baselineSha256)=>({schema:'tama-'+model+'-pn512-paced-stock-diagnostic-v1',model,format,firmwareSha256:fwHash,baselineSha256,steps:[
 {op:'keys',at:0,mask:1},{op:'keys',at:0,mask:0},{op:'tx',at:0,turn:1,bytes:[0x26]},
 {op:'rx',at:0,turn:1,bytes:Array.from({length:132},(_,i)=>i),appendCrc:true,delayCycles:9000},
 {op:'tick',at:0,amountUs:8000,after:240000}]});
for(const [model,format] of [['fouru','4UQ1'],['fouruplus','CCP1']]){
 test(model+' actual paced candidate zero-instruction checkpoint identity and no unsolicited frame',async()=>{
  const binary=await read('./'+model+'-pn512-paced-disposable.wasm'),old=await read('./'+model+'-pn512-native-disposable.wasm'),review={model,format,firmwareSha256:fwHash,traceSha256:'1'.repeat(64)};
  const probe=await read('./'+model+'-paced-consumption-probe.wasm'),baseline=await generatedPacedBaseline({model,binary:probe});
  const a=await openDisposableNfcPane({binary:old,firmware,review,disposableConsent:true});try{a.restore(baseline);assert.deepEqual(a.capture(),baseline);}finally{a.free();}
  const shipped=await read(model==='fouru'?'../fouru-clock-local.wasm':'../normal-color/fouruplus-core.wasm');
  assert.equal(sha(shipped),model==='fouru'?'52317981c42ba777536e6d0cbc8bcd2bfb3119fadb7b3a875c0777ac7891a813':'f9e77e74c63feec40f363ee639d614aaaf60d994c9b8c6b15278c5f442ffd5d8');
  const {instance:{exports:e}}=await WebAssembly.instantiate(shipped,{});e._initialize();const plusModel=model==='fouruplus',mem=(ptr,n)=>new Uint8Array(e.memory.buffer,ptr,n);
  mem((plusModel?e.color_rom:e.fouru_rom_input)(),firmware.length).set(firmware);mem((plusModel?e.color_digest:e.fouru_sha_input)(),32).set(Buffer.from(fwHash,'hex'));
  assert.equal(plusModel?e.color_open(14,firmware.length):e.fouru_open(),1);
  const blob=plusModel?e.color_blob:e.fouru_snap_io,restore=plusModel?e.color_restore:e.fouru_restore,save=plusModel?e.color_save:e.fouru_save;
  mem(blob(),baseline.length).set(baseline);assert.equal(restore(baseline.length),1);assert.equal(save(),baseline.length);assert.deepEqual(mem(blob(),baseline.length).slice(),baseline);

  const b=await openDisposablePacedNfcPane({binary,firmware,review,disposableConsent:true});
  try{assert.equal(b.cycles(),0n);b.restore(baseline);assert.deepEqual(b.capture(),baseline);
   assert(b.begin());assert.equal(b.take(),null);assert.equal(b.offer(1,Uint8Array.of(1),false,9000),false);assert.throws(()=>b.capture(),/No native checkpoint/);
   assert.deepEqual(b.consumption(),{completedTurns:0,receiveBytes:0});assert(b.finish());assert.deepEqual(b.capture(),baseline);
  }finally{b.free();}
  const trace=enc(makeTrace(model,format,sha(baseline))),r={...review,revision:'GENERATED NEGATIVE TEST',baselineSha256:sha(baseline),captureSha256:sha(trace)};delete r.traceSha256;
  const args={binary,firmware,baseline,capture:trace,review:r,authorized:true};
  // Generated blank core cannot claim a measured TX or a review receipt.
  await assert.rejects(inspectAuthorizedPacedNfcTrace(args),/Actual native host TX differs/);
  const badorig={...args,baseline:Uint8Array.from(baseline)};badorig.baseline[0]^=1;await assert.rejects(inspectAuthorizedPacedNfcTrace(badorig),/cross-variant/);
  const flag=new AbortController();flag.abort();await assert.rejects(inspectAuthorizedPacedNfcTrace({...args,signal:flag.signal}),/Canceled/);
  const other=await read('./'+(model==='fouru'?'fouruplus':'fouru')+'-pn512-paced-disposable.wasm');await assert.rejects(inspectAuthorizedPacedNfcTrace({...args,binary:other}),/Wrong measured model/);
 });
 test(model+' actual native generated consumption and discard quarantine',async()=>{
  const probe=await read('./'+model+'-paced-consumption-probe.wasm'),r=await runPacedConsumptionProbe({model,binary:probe});
  assert.equal(r.format,format);assert.equal(r.completedTurns,2);assert.equal(r.receiveBytes,136);assert.equal(r.guestRegisterDiscardQuarantined,3);assert.equal(r.hostOverflowQuarantined,2);assert.equal(r.guestVerified,false);assert.equal(r.unlocks,false);
 });
}
test('paced grammar exact CRC/delay, schema, keys, turn, byte geometry, duration',()=>{
 const raw=makeTrace('fouru','4UQ1',blank),check=t=>parsePacedNfcCapture({capture:enc(t),model:'fouru'});
 assert.equal(check(raw).receiveBytes,134);assert.equal(check(raw).turns,1);
 for(const mutate of [
  t=>t.schema='tama-fouru-pn512-host-stock-diagnostic-v1',
  t=>t.format='CCP1',t=>t.steps[3].appendCrc=1,t=>t.steps[3].delayCycles=-1,
  t=>t.steps[3].bytes=new Array(273).fill(0),t=>t.steps[3].turn=2,t=>t.steps[2].at=1,
  t=>t.steps[1].mask=1,t=>t.steps[2].op='guest-write',t=>t.steps.pop(),t=>t.steps[4].amountUs=8001
 ]){const t=structuredClone(raw);mutate(t);assert.throws(()=>check(t));}
 const oversized=new Uint8Array(1024*1024+1);Object.defineProperty(oversized,'length',{value:1});assert.throws(()=>parsePacedNfcCapture({capture:oversized,model:'fouru'}),/bounded/);
});
