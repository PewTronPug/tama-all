// Exact compiled owner runtime, diagnostic-only: never loads a ROM or calls
// private key preparation. Accepts only the reviewed full candidate hashes.
import {inspectParadiseNativeWire} from './paradise-link-quiet.mjs';
import {nativeByteLength} from './native-byte-length.mjs';
export const FULL_LINK_ROOM=Object.freeze({
 baselineJs:'ad0cc942fa7875522b2c89c83abef6efdc59e279d1eae5ff9340dbbcc65f8188',
 baselineWasm:'7724e269d74ea2d627ba62dbbd8bad021867f01877c351f2622468cd3b4a7545',
 candidateJs:'2edb00660b30eb3855f724c8134754418bfaf9a46e3db7ce319589728d0ef408',
 candidateWasm:'c947067e880de0987acb829f50f7a220aac343f6bfd88add3322c6362fab6587'
});
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
const digest=async b=>hex(await crypto.subtle.digest('SHA-256',b));
const expected=['wire_clear','wire_rx','wire_take','wire_status','wire_pending','wire_discard_status','wire_session_epoch'];
export async function openCompiledLinkRoomRuntime({js,wasm}={}){
 const jsLen=nativeByteLength(js),wasmLen=nativeByteLength(wasm);if(jsLen<1||wasmLen<1||jsLen>65536||wasmLen>2*1024*1024)throw Error('Require exact owner-local compiled diagnostic files.');
 const code=new Uint8Array(js),bytes=new Uint8Array(wasm);
 if(await digest(code)!==FULL_LINK_ROOM.candidateJs||await digest(bytes)!==FULL_LINK_ROOM.candidateWasm)throw Error('Compiled diagnostic runtime pin mismatch.');
 const module=await WebAssembly.compile(bytes);
 const exports=new Map(WebAssembly.Module.exports(module).map(x=>[x.name,x.kind]));
 if(expected.some(name=>exports.get('browsercore_'+name)!=='function'))throw Error('Missing reviewed native diagnostic ABI.');
 const runtime=await import('data:text/javascript;base64,'+btoa(String.fromCharCode(...code)));
 if(typeof runtime.initSync!=='function'||typeof runtime.BrowserCore!=='function'||expected.some(name=>typeof runtime.BrowserCore.prototype[name]!=='function'))throw Error('Compiled wrapper ABI mismatch.');
 runtime.initSync({module});
 return Object.freeze({BrowserCore:runtime.BrowserCore,identity:FULL_LINK_ROOM,stockAccepted:false,unlocks:false});
}
export async function smokeCompiledLinkRoom(options){
 const {BrowserCore}=await openCompiledLinkRoomRuntime(options);
 const a=new BrowserCore(),b=new BrowserCore();
 try{
  for(const guest of [a,b]){
   if(guest.wire_clear()!==false||guest.wire_rx(Uint8Array.of(0))!==false||
    !(guest.wire_take() instanceof Uint8Array)||guest.wire_take().length||
    !(guest.wire_status() instanceof Uint32Array)||guest.wire_status().length||
    !(guest.wire_pending() instanceof Uint32Array)||guest.wire_pending().length||
    !(guest.wire_discard_status() instanceof BigUint64Array)||guest.wire_discard_status().length||
    !(guest.wire_session_epoch() instanceof BigUint64Array)||guest.wire_session_epoch().length)throw Error('Unloaded guest admitted native state or transport.');
   let rejected=false;try{inspectParadiseNativeWire(guest);}catch{rejected=true;}
   if(!rejected)throw Error('Unloaded runtime incorrectly admitted a reviewed cable.');
  }
  return Object.freeze({stamp:'UNLOADED FULL NATIVE DIAGNOSTIC ONLY',twoIndependentEmptyGuests:true,diagnosticAbi:true,wireRefused:true,firmwareLoaded:false,guestVerified:false,losslessVerified:false,unlocks:false});
 }finally{a.free();b.free();}
}
