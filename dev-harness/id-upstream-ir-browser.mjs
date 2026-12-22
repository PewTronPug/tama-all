import {nativeByteLength} from './native-byte-length.mjs?v=native-companion-owned-2';
// Separate GPL upstream 4 MiB iD runtime. Never normalize into an 8 MiB CCP1.
export const ID_UPSTREAM=Object.freeze({
 revision:'f058024258e9db92447fc6cfbdf2287b6571731e',
 js:'71f9a2c4a0ca60f29dd3f9614c6acec4516a604c3a5e413bd2cda3602551819c',
 wasm:'5c9ddf8e296754d4c9b37f3534c27651373d1c49bedd7419b45e4a1950aad45d'
});
const PRIVATE=new WeakMap();
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const isInt=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const time=x=>typeof x==='bigint'&&x>=0n&&x<=0xffffffffffffffffn;
const split=t=>[Number(t&0xffffffffn),Number(t>>32n)];

export async function openUpstreamIdIr({glue,binary,firmware,review,checkpoint,disposableConsent}={}){
 const r=review&&{...review},known=checkpoint&&PRIVATE.get(checkpoint);
 if(disposableConsent!==true||r?.model!=='id'||r?.variant!=='standard-id'||!hash(r.firmwareSha256)||
    !hash(r.captureSha256)||!isInt(r.peerId,1,0xffffffff)||nativeByteLength(firmware)!==0x400000||
    nativeByteLength(glue)<1||nativeByteLength(glue)>1024*1024||nativeByteLength(binary)<1||nativeByteLength(binary)>1024*1024||
    checkpoint&&(!known||known.firmwareSha256!==r.firmwareSha256))
   throw Error('Require same reviewed standard 4 MiB iD and a disposable IR lab scope; no CCP1 or outside session.');
 const js=new Uint8Array(glue),wasm=new Uint8Array(binary),rom=new Uint8Array(firmware),image=known?.flash.slice()??rom;
 const [jsHash,wasmHash,romHash]=await Promise.all([digest(js),digest(wasm),digest(rom)]);
 if(jsHash!==ID_UPSTREAM.js||wasmHash!==ID_UPSTREAM.wasm||romHash!==r.firmwareSha256)
   throw Error('Pinned original iD software or firmware identity mismatch.');
 // Exact upstream browser glue, no external dependencies loaded.
 const module=await WebAssembly.compile(wasm);
 const blobUrl=URL.createObjectURL(new Blob([js],{type:'text/javascript'}));
 let glueModule;
 try{glueModule=await import(blobUrl);}finally{URL.revokeObjectURL(blobUrl);}
 const m=await glueModule.default({noInitialRun:true,print(){},printErr(){},locateFile(){throw Error('Unexpected runtime dependency.');},
   instantiateWasm(info,receive){const actual=new WebAssembly.Instance(module,info);receive(actual,module);return actual.exports;}});
 function bytes(content,fn){
   const ptr=m._malloc(content.length);
   if(!ptr)throw Error('Isolated upstream runtime has no memory.');
   try{m.HEAPU8.set(content,ptr);return fn(ptr);}
   finally{m._free(ptr);}
 }
 const name=new TextEncoder().encode('id\0');
 const index=Array.from({length:m._tw_device_count()},(_,i)=>i).find(i=>m.UTF8ToString(m._tw_device_name(i))==="id");
 const expected=index===undefined?0:m._tw_device_rom_size(index);
 if(expected!==rom.length)throw Error(`Native original iD geometry differs (${expected}).`);
 const bootStatus=bytes(name,a=>bytes(image,b=>m._tw_boot(a,b,image.length)));
 if(bootStatus!==0)throw Error(`Native original iD constructor refused exact geometry (${bootStatus}).`);
 let alive=true,attached=false,pending=null,lastClock=null,lastOffer=null,lastRelease=null,quarantined=false,drained=0;
 const owns=()=>{if(!alive)throw Error('Isolated upstream iD guest discarded.');
   if(pending)throw Error('Wait for the exact isolated upstream checkpoint operation.');};
 if(known&&bytes(known.native.slice(),p=>m._tw_session_restore(p,known.native.length))!==1){
   alive=false;throw Error('Fresh original iD native session restore failed; guest discarded.');
 }
 function stats(){const ptr=m._malloc(512);if(!ptr)throw Error('No temporary diagnostics buffer.');
   try{const n=m._tw_link_stats(ptr,512);if(!isInt(n,1,511))throw Error('Invalid upstream stats size.');
     return Object.freeze(JSON.parse(new TextDecoder().decode(m.HEAPU8.slice(ptr,ptr+n))));
   }finally{m._free(ptr);}
 }
 return Object.freeze({model:'id',variant:'standard-id',geometry:rom.length,checkpointFormat:'upstream-private-session',guestVerified:false,unlocks:false,
   clock(next){owns();if(!attached||!time(next)||lastClock!==null&&next<lastClock)throw Error('Use monotonic measured IR microseconds.');
     m._tw_link_set_now(...split(next));lastClock=next;},
   attach(){owns();if(attached||quarantined)return false;m._tw_link_enable(1);attached=true;drained=0;lastClock=lastOffer=lastRelease=null;return true;},
   detach(){owns();if(!attached)return false;const s=stats();
     // Original ABI resets its link queues on disable, and bytes_in counts
     // enqueued, not guest-consumed bytes. Never checkpoint an unprovable RX.
     if(lastOffer!==null||s.bytes_in||s.bytes_out!==drained||s.collisions||s.overflows||s.reorder_late)quarantined=true;
     m._tw_link_enable(0);attached=false;lastClock=null;return true;},
   state(){owns();return quarantined?'discard-required':attached?'attached':'detached';},
   offer({peer,byte,at,duration}={}){
     owns();
     if(!attached||lastClock===null||peer!==r.peerId||!isInt(byte,0,255)||!time(at)||
        !isInt(duration,1,65535)||at>lastClock||lastOffer!==null&&at<=lastOffer||lastRelease!==null&&at<lastRelease)throw Error('Exact authorized measured IR byte/time metadata required.');
     const queued=m._tw_link_inject(peer,byte,...split(at),duration)===1;
     if(queued)lastOffer=at;return queued;
   },
   release(at){
     owns();if(!attached||lastClock===null||!time(at)||at<lastClock)throw Error('Cannot release stale IR receive time.');
     m._tw_link_release_at(...split(at));lastClock=lastRelease=at;
   },
   take(){
     owns();if(!attached)throw Error('The isolated IR cable is detached.');
     const byte=m._tw_link_drain();
     if(byte<0)return null;drained++;return Object.freeze({byte,currentTxDurationUs:m._tw_link_tx_dur_us()});
   },
   stats(){owns();return stats();},
   tick(cycles){owns();if(!isInt(cycles,1,200000))throw Error('Bound explicit native iD cycles per step.');m._tw_run_cycles(cycles);},
   input(mask){owns();if(!isInt(mask,0,7))throw Error('Use native iD A/B/C input.');m._tw_buttons(mask);},
   cycles(){owns();return m._tw_cycles();},
   frame(){
     owns();const width=m._tw_frame_w(),height=m._tw_frame_h(),ptr=m._tw_frame();
     if(!isInt(width,1,1024)||!isInt(height,1,1024)||!isInt(ptr,1,m.HEAPU8.length-width*height*4))
       throw Error('Unexpected upstream native LCD shape.');
     return {width,height,rgba:m.HEAPU8.slice(ptr,ptr+width*height*4)};
   },
   async capture(){
     owns();if(quarantined)throw Error('Unconfirmed upstream IR consumption; discard this guest instead of checkpointing.');if(attached)throw Error('Detach the isolated IR cable before checkpointing.');
     const token={};pending=token;
     try{
       const n=m._tw_session_size(),length=m._tw_flash_size(),base=m._tw_flash_ptr();
       if(!isInt(n,1,8*1024*1024)||length!==rom.length||base<=0)throw Error('Unexpected upstream native save shape.');
       const ptr=m._malloc(n);if(!ptr)throw Error('No temporary native checkpoint buffer.');
       let native;
       try{if(m._tw_session_write(ptr,n)!==n)throw Error('Native standard iD checkpoint rejected.');
         native=m.HEAPU8.slice(ptr,ptr+n);
       }finally{m._free(ptr);}
       const flash=m.HEAPU8.slice(base,base+length),stateSha256=await digest(native),flashSha256=await digest(flash);
       if(!alive||pending!==token)throw Error('Checkpoint operation was discarded.');
       const receipt=Object.freeze({model:'id',format:'upstream-private-session',firmwareSha256:r.firmwareSha256,stateSha256,flashSha256});
       PRIVATE.set(receipt,{native,flash,firmwareSha256:r.firmwareSha256});return receipt;
     }finally{if(pending===token)pending=null;}
   },
   free(){if(alive){m._tw_link_enable(0);alive=false;}}
 });
}
