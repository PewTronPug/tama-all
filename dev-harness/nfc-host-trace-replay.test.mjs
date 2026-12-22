import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {join} from 'node:path';
import {generatedNfcHostTrace,inspectAuthorizedNfcHostTrace} from './nfc-host-trace-replay.mjs';
const dir=process.env.NFC_INTERACTIVE_WASM_DIR,z='0'.repeat(64),enc=o=>new TextEncoder().encode(JSON.stringify(o));
const t=(model,format)=>({schema:'tama-'+model+'-pn512-host-generated-v1',model,format,firmwareSha256:z,baselineSha256:z,steps:[
 {op:'guest-write',at:0,byte:0x30},{op:'guest-write',at:0,byte:0x31},{op:'guest-start',at:0},
 {op:'tick',at:0,amountCycles:2,after:2},{op:'tx',at:2,turn:1,bytes:[0x30,0x31]},{op:'rx',at:2,turn:1,bytes:[0x40]},{op:'guest-read',at:2,byte:0x40}]});
for(const [model,format] of [['fouru','4UQ1'],['fouruplus','CCP1']]){
 test(model+' exact native host FIFO capture, same family only',{skip:!dir},async()=>{
  const binary=await readFile(join(dir,model+'-interactive.wasm')),raw=t(model,format);
  assert.deepEqual(await generatedNfcHostTrace({binary,capture:enc(raw),model}),{stamp:'SYNTHETIC TEST ONLY',model,format,steps:7,turns:1,rx:1,tx:2,cycles:'2',rfVerified:false,guestVerified:false,unlocks:false});
  const wrong=t(model,format);wrong.steps[4].bytes=[0x30,0x32];await assert.rejects(generatedNfcHostTrace({binary,capture:enc(wrong),model}),/transmit differs/);
  const unread=t(model,format);unread.steps.pop();await assert.rejects(generatedNfcHostTrace({binary,capture:enc(unread),model}),/not quiet/);
  const old=t(model,format);old.steps[5].turn=2;await assert.rejects(generatedNfcHostTrace({binary,capture:enc(old),model}),/reply turn/);
  const foreign=t(model,format==='CCP1'?'4UQ1':'CCP1');await assert.rejects(generatedNfcHostTrace({binary,capture:enc(foreign),model}),/distinct/);
 });
}
test('stock grammar rejects generated controls and foreign checkpoint before native boot',async()=>{
 const binary=await readFile(new URL('./fouru-pn512-native-disposable.wasm',import.meta.url)),firmware=new Uint8Array(8*1024*1024),raw=t('fouru','4UQ1'),review={model:'fouru',format:'4UQ1',revision:'Generated negative',firmwareSha256:z,baselineSha256:z,captureSha256:z};
 raw.schema='tama-fouru-pn512-host-stock-diagnostic-v1';const args={binary,firmware,baseline:new TextEncoder().encode('4UQ1dummy'),capture:enc(raw),review,authorized:true};
 await assert.rejects(inspectAuthorizedNfcHostTrace(args),/Generated register/);
 raw.steps=raw.steps.filter(s=>!s.op.startsWith('guest-')).map(s=>{if(s.op!=='tick')return s;const {amountCycles,...other}=s;return {...other,amountUs:amountCycles};});
 await assert.rejects(inspectAuthorizedNfcHostTrace({...args,capture:enc(raw),baseline:new TextEncoder().encode('CCP1dummy')}),/cross-variant/);
 await assert.rejects(inspectAuthorizedNfcHostTrace({...args,capture:enc(raw)}),/digest mismatch/);
 await assert.rejects(inspectAuthorizedNfcHostTrace({...args,review:{...review,format:'CCP1'}}),/Distinct authorized/);
});

test('PN512 capture rejects spoofed oversized native view before model boot',{skip:!dir},async()=>{
 const binary=await readFile(join(dir,'fouru-interactive.wasm')),valid=enc(t('fouru','4UQ1')),oversized=new Uint8Array(1024*1024+1);oversized.fill(32);oversized.set(valid);
 Object.defineProperty(oversized,'length',{value:1});await assert.rejects(generatedNfcHostTrace({binary,capture:oversized,model:'fouru'}),/bounded host-capture/);
});

test('late microtask cancellation after final native step cannot return success',{skip:!dir},async()=>{
 const binary=await readFile(join(dir,'fouru-interactive.wasm')),controller=new AbortController();let count=0;
 const signal={get aborted(){if(++count===10)queueMicrotask(()=>controller.abort());return controller.signal.aborted;}};
 await assert.rejects(generatedNfcHostTrace({binary,capture:enc(t('fouru','4UQ1')),model:'fouru',signal}),/Canceled/);
});
