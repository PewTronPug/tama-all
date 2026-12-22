// Read-only inventory of exact shipped software artifacts. Never instantiate,
// load a firmware/save, call a WASM export, or inspect protected exports.
const artifacts=Object.freeze({
 pix:Object.freeze({name:'pix_fast_bg.wasm',size:680761,sha:'295323665fd507b1b834a569a63813d54c21fa745275951936fc1ac1278b0564'}),
 pixparty:Object.freeze({name:'pocketpet_wasm_bg.wasm',size:677293,sha:'be4473f71104c03226772269d32f2713ff4fcce2ee60a893d6f28da4aa5cc279'}),
});
const opticalNames=Object.freeze(['ci_init','ci_event','ci_shutter','ci_dma']);
export async function inspectPinnedPixOpticalArtifact({model,bytes}={}) {
 const expected=Object.hasOwn(artifacts,model)&&artifacts[model];
 if(!expected||!(bytes instanceof Uint8Array)||bytes.byteLength!==expected.size)throw Error('Unknown Pix optical software artifact');
 const owned=Uint8Array.from(bytes);
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',owned)),x=>x.toString(16).padStart(2,'0')).join('');
 if(sha!==expected.sha)throw Error('Unknown Pix optical software artifact');
 const module=await WebAssembly.compile(owned);
 const optical=WebAssembly.Module.exports(module).filter(e=>e.kind==='function'&&opticalNames.includes(e.name));
 if(optical.length!==opticalNames.length)throw Error('Unexpected optical software ABI');
 return Object.freeze({stamp:'SHIPPED SOFTWARE ABI ONLY',model,artifact:expected.name,sha,
  helperNames:Object.freeze(opticalNames.slice()),instances:0,scanReady:false,guestVerified:false,unlocks:false});
}
