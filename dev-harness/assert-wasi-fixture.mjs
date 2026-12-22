// Denied WASI descriptor functions only, used by generated assertion probes.
// A native assert trap or proc_exit is a failed test, never an apparent pass.
const admitted=new Set(['fd_write','fd_close','fd_seek','proc_exit']);
export async function instantiateAssertWasi(compiled){
 const module=compiled instanceof WebAssembly.Module?compiled:await WebAssembly.compile(compiled);
 if(WebAssembly.Module.imports(module).some(x=>x.module!=='wasi_snapshot_preview1'||x.kind!=='function'||!admitted.has(x.name)))throw Error('Unexpected generated assertion probe imports.');
 const instance=await WebAssembly.instantiate(module,{wasi_snapshot_preview1:{fd_write:()=>8,fd_close:()=>8,fd_seek:()=>8,proc_exit:()=>{throw Error('Generated native assertion failed.');}}});
 return {instance,module};
}
