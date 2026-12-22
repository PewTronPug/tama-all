import {nativeByteLength} from './native-byte-length.mjs';
// Isolated opt-in generated circuit test. Never admit a retail binary or
// interact with a running player. No fetch or persistent storage.
const stamp='SYNTHETIC TEST ONLY';
const pinnedSha256='a244e7cd2df0207f4b4861757df3ee7d46dedc3b7365d4b9c8660de7e816fc43';
const abi=['_initialize','ir_lab_run','memory'];
const allowedImports=new Set(['fd_write','fd_close','fd_seek','proc_exit']);
export async function runArchivedIrWasmFixture(bytes){
 if(nativeByteLength(bytes)<1||nativeByteLength(bytes)>1048576)
  throw new TypeError('Expected the separately built IR fixture WASM.');
 // Clone before awaiting so no caller can swap the bytes after checking.
 const fixture=new Uint8Array(bytes);
 const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',fixture));
 const hash=Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('');
 if(hash!==pinnedSha256)throw Error('IR fixture SHA-256 does not match the pinned build.');
 const module=await WebAssembly.compile(fixture);
 const exports=WebAssembly.Module.exports(module);
 if(exports.map(x=>x.name).sort().join(',')!==abi.join(',')||
    exports.some(x=>x.kind!==(x.name==='memory'?'memory':'function')))
  throw Error('Unexpected IR fixture export interface.');
 if(WebAssembly.Module.imports(module).some(x=>x.module!=='wasi_snapshot_preview1'||x.kind!=='function'||!allowedImports.has(x.name)))
  throw Error('Unexpected IR fixture import interface.');
 const instance=await WebAssembly.instantiate(module,{wasi_snapshot_preview1:{
  fd_close:()=>8,fd_seek:()=>8,fd_write:()=>8, // No stdout or stderr access from the fixture.
  proc_exit:()=>{throw Error('IR fixture aborted; a native assertion or initialization failed.');},
 }});
 instance.exports._initialize();
 if(instance.exports.ir_lab_run()!==0)throw Error('IR fixture returned failure.');
 return Object.freeze({stamp,deviceFamily:'legacy Color IR',passed:true,stockVerified:false,unlocks:false,clock:'guest cycles'});
}
