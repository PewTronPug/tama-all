// Separate upstream PN512 generated RF diagnostic only. No firmware, card
// payload or live device hooks. Pinned source and bytecode; no OS I/O.
import {nativeByteLength} from './native-byte-length.mjs';
export const NFC_DEP_GENERATED_SHA256='2ecd6c81d7e1800f7ad7be78a6785eb8b07a2a62efaf0567f9a209b5f4183565';
const ids=Object.freeze({fouru:1,fouruplus:2});
export async function runGeneratedNativeDep(options){
 if(!options||Reflect.ownKeys(options).length!==2||!Object.hasOwn(options,'binary')||!Object.hasOwn(options,'model'))throw Error('Only an exact generated RF fixture and model may be selected.');
 const {binary,model}=options;const n=nativeByteLength(binary);
 if(!Object.hasOwn(ids,model)||n<1||n>2*1024*1024)throw Error('Select exact generated 4U or 4U+ RF probe.');
 const owned=new Uint8Array(binary),sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',owned)),v=>v.toString(16).padStart(2,'0')).join('');
 if(sha!==NFC_DEP_GENERATED_SHA256)throw Error('Generated native RF pin mismatch.');
 const m=await WebAssembly.compile(owned);
 if(WebAssembly.Module.exports(m).map(x=>x.name).sort().join(',')!=='_initialize,memory,nfc_dep_fixture')throw Error('Unknown native RF fixture ABI.');
 const denied=()=>8, allowed={fd_close:denied,fd_prestat_get:denied,fd_prestat_dir_name:denied,fd_seek:denied};
 let memory,log='';
 allowed.fd_write=(fd,iovs,count,written)=>{
  if((fd!==1&&fd!==2)||count<0||count>16||!memory)return 8;
  try{const d=new DataView(memory.buffer);if(iovs<0||written<0||iovs+count*8>d.byteLength||written+4>d.byteLength)return 21;
   let total=0;for(let i=0;i<count;i++){const start=d.getUint32(iovs+8*i,true),size=d.getUint32(iovs+8*i+4,true);if(start+size>d.byteLength||size>4096||total+size>4096)return 21;
    total+=size;log=(log+new TextDecoder().decode(new Uint8Array(memory.buffer,start,size))).slice(-4096);}
   d.setUint32(written,total,true);return 0;
  }catch{return 21;}
 };
 allowed.proc_exit=code=>{throw Error('Generated native RF assertion failed ('+code+'): '+log);};
 if(WebAssembly.Module.imports(m).some(i=>i.module!=='wasi_snapshot_preview1'||i.kind!=='function'||!Object.hasOwn(allowed,i.name)))throw Error('Unexpected RF fixture imports.');
 const {exports:e}=await WebAssembly.instantiate(m,{wasi_snapshot_preview1:allowed});memory=e.memory;e._initialize();
 if(e.nfc_dep_fixture(ids[model])!==ids[model])throw Error('Native RF probe refused chosen profile.');
 return Object.freeze({stamp:'SYNTHETIC TEST ONLY',model,upstreamProfile:model==='fouru'?'4u-plain':'4u',nativeAirRate:212000,
   nativeCrc:true,typeAActivation:true,atrLlcp:true,snepThreeFragments:true,syntheticMimeOnly:true,replyDelayCycles:9000,retailFirmware:false,guestVerified:false,unlocks:false});
}
