import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {generatedOriginalIdEchoFirmware} from './s1c33-generated-ir-fixtures.mjs';
import {observeIdMediaWindows} from './id-media-native-window.mjs';
const binary=await readFile(new URL('./id-stock-native.wasm',import.meta.url));
const firmware=generatedOriginalIdEchoFirmware(),firmwareSha256=createHash('sha256').update(firmware).digest('hex');
const plans=Object.fromEntries(['ordinary-ir','photo-dress','photo-background','movie-play'].map((k,i)=>[k,{
 steps:[{mask:i,cycles:1050},{mask:0,cycles:1100+i*100}],reviewedFrameSha256:null
}]));
const args={binary,firmware,firmwareSha256,authorized:true,plans,generated:true};
test('4 actual native CPU routes, 8 samples, exact clean-vs-observed terminal state/LCD; no media claim',async()=>{
 const r=await observeIdMediaWindows(args);
 A.equal(r.routes.length,4);A.equal(r.routes.reduce((n,x)=>n+x.lcdSamples,0),8);
 A(r.routes.every(x=>x.nativeStateParity&&!x.reviewedCueMatched));A(!r.transportObserved&&!r.mediaReceived&&!r.unlocks);
});
test('reject duplicate routes, iD L geometry, unauthorised input and unbound stock cues',async()=>{
 await A.rejects(observeIdMediaWindows({...args,plans:{...plans,'movie-play':plans['ordinary-ir']}}),/relabel/);
 await A.rejects(observeIdMediaWindows({...args,authorized:false}),/authorized/);
 await A.rejects(observeIdMediaWindows({...args,firmware:new Uint8Array(0x800000)}),/4 MiB/);
 await A.rejects(observeIdMediaWindows({...args,generated:false}),/reviewed native LCD/);
 await A.rejects(observeIdMediaWindows({...args,firmwareSha256:'a'.repeat(64)}),/fingerprint/);
});
test('reject caller-owned ArrayBuffer without overwriting it',async()=>{
 const binaryBuffer=Uint8Array.from(binary).buffer, before=Array.from(new Uint8Array(binaryBuffer));
 await A.rejects(observeIdMediaWindows({...args,binary:binaryBuffer}),/native Uint8Array/);
 A.deepEqual(Array.from(new Uint8Array(binaryBuffer)),before);
});
test('abort before or during hashing; never return receipt',async()=>{
 const aborted=new AbortController();aborted.abort();
 await A.rejects(observeIdMediaWindows({...args,signal:aborted.signal}),/Canceled/);
 const active=new AbortController();
 const run=observeIdMediaWindows({...args,signal:active.signal});active.abort();
 await A.rejects(run,/Canceled/);
});
