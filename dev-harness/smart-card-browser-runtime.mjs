import {nativeByteLength} from './native-byte-length.mjs?v=native-companion-owned-2';
// Test-only Smart browser runtime. Public API never accepts firmware or
// card media and cannot alter/reissue a real card or any native use limit.
const pin='2eb9ebf37ef21e4fecaa351d8a51b59f926e41eca570f425b240df560b4a6127';
const imports=new Set(['environ_get','environ_sizes_get','fd_close','fd_prestat_get','fd_prestat_dir_name','fd_seek','fd_write','proc_exit']);
const valid=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const hex=b=>Array.from(b,v=>v.toString(16).padStart(2,'0')).join('');
export function makeGeneratedSmartBank(){
 const bank=new Uint8Array(0x1000000);
 bank.set(new TextEncoder().encode('GP-SPIF-HEADER--'));
 new DataView(bank.buffer).setUint32(0x7c,0x9000,true);
 return bank;
}
// The exact allowlisted WASI functions receive no environment, filesystem or
// process permissions. No firmware payload or debug record leaves the pane.
export async function instantiateSmartCardLab(module){
 const declared=WebAssembly.Module.imports(module);
 if(declared.some(x=>x.module!=='wasi_snapshot_preview1'||x.kind!=='function'||!imports.has(x.name)))
  throw Error('Unexpected generated Smart runtime imports.');
 let instance;
 const readonly=Object.fromEntries([...imports].map(name=>[name,()=>8]));
 readonly.environ_get=()=>0;
 readonly.environ_sizes_get=(a,b)=>{
   const view=new DataView(instance.exports.memory.buffer);view.setUint32(a,0,true);view.setUint32(b,0,true);return 0;
 };
 readonly.proc_exit=()=>{throw Error('Generated Smart card runtime exited.');};
 instance=await WebAssembly.instantiate(module,{wasi_snapshot_preview1:readonly});
 instance.exports._initialize();
 return instance;
}

export async function openSmartGeneratedCard({binary,syntheticConsent}={}){
 if(syntheticConsent!==true||nativeByteLength(binary)<1||nativeByteLength(binary)>2*1024*1024)
   throw Error('Open only the private generated Smart card software diagnostic.');
 const owned=new Uint8Array(binary);
 if(hex(new Uint8Array(await crypto.subtle.digest('SHA-256',owned)))!==pin)
   throw Error('Exact pinned Smart card browser runtime required.');
 const {exports:e}=await instantiateSmartCardLab(await WebAssembly.compile(owned));
 const view=(p,n)=>new Uint8Array(e.memory.buffer,p,n);
 const firmware=makeGeneratedSmartBank(),ptr=e.web_reserve();
 if(!ptr)throw Error('Generated Smart boot buffer unavailable.');
 view(ptr,firmware.length).set(firmware);
 if(e.web_open(firmware.length)!==1)throw Error('Generated Smart firmware preflight rejected.');
 let live=true,usedRestore=false,everMounted=false;
 const owns=()=>{if(!live)throw Error('Generated Smart candidate already disposed.');};
 const close=()=>{if(live){live=false;e.web_close();}};
 return Object.freeze({stamp:'SYNTHETIC TEST ONLY',cardMedia:'fixed generated 128 KiB',
   cardBusVerified:false,stockCardVerified:false,activePetSafetyVerified:false,replacementAllowed:false,unlocks:false,
   probe(){owns();const v=e.web_fixture_card_flags();
     return Object.freeze({revision:e.web_fixture_card_revision(),mounted:Boolean(v&1),chipSelected:Boolean(v&2),
       pendingCardBytes:Boolean(v&4),internalNorBusy:Boolean(v&8),cardReads:e.web_fixture_card_reads(),
       norRevision:e.web_flash_revision(),nativeCycles:e.sm_cycles()});
   },
   mount(expected){
     owns();if(!valid(expected,0xffffffff)||everMounted)return false;
     const inserted=e.web_fixture_card_mount(expected)===1;if(inserted)everMounted=true;return inserted;
   },
   eject(expected){owns();return valid(expected,0xffffffff)&&e.web_fixture_card_eject(expected)===1;},
   snapshot(){
     owns();const n=e.web_fixture_card_rtc_snapshot();
     if(!n)throw Error('Snapshot needs detached generated card and quiet native state.');
     return view(e.web_rtc_slot(),n).slice();
   },
   restore(state){
     owns();const n=nativeByteLength(state);
     if(usedRestore||everMounted||e.sm_cycles()!==0n||n<1||n>0x40000)
       throw Error('Restore requires a fresh generated detached guest.');
     usedRestore=true;
     try{view(e.web_rtc_slot(),n).set(state);
      if(e.web_fixture_card_rtc_install(n)!==1)throw Error('Native generated Smart restore rejected; guest discarded.');
     }catch(e){close();throw e;}
   },
   free:close
 });
}
