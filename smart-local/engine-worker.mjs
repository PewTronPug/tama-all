import {openLiveNor} from './nor-live.mjs';
let liveNor;
// Smart runtime transport. Loads the interpreter asset, never uploads guest bytes.
const size=16*1024*1024;
let x,busy=false,active=false,generation=0,sequence=0;
async function instantiate() {
  let memory;
  const wasi={environ_sizes_get(n,len){const v=new DataView(memory.buffer);v.setUint32(n,0,true);v.setUint32(len,0,true);return 0;},environ_get(){return 0;},proc_exit(){throw Error('Interpreter exited');}};
  for (const name of ['fd_close','fd_prestat_get','fd_prestat_dir_name','fd_seek','fd_write']) wasi[name]=()=>8;
  const url=new URL('./web-engine.wasm',import.meta.url);
  const response=await fetch(url);
  if(!response.ok) throw Error('Interpreter unavailable');
  const {instance}=await WebAssembly.instantiate(await response.arrayBuffer(),{wasi_snapshot_preview1:wasi});
  memory=instance.exports.memory;instance.exports._initialize();return instance.exports;
}
self.onmessage=async({data:m})=>{
  if(!m||!Number.isSafeInteger(m.id)||m.id<0) return;
  const reply=(data,transfer=[])=>self.postMessage({id:m.id,...data},transfer);
  if(busy){reply({error:'Wait for the outstanding request'});return;}
  busy=true;
  try {
    if(m.op==='open'){
      if(active)throw Error('Close the current session first');
      if(!(m.image instanceof ArrayBuffer)||m.image.byteLength!==size)throw Error('Expected a 16 MiB Smart image');
      x??=await instantiate();
      liveNor=await openLiveNor(m.image,m.romHash);
      const slot=x.web_reserve();
      if(!slot)throw Error('No available image slot');
      try{
        new Uint8Array(x.memory.buffer,slot,size).set(liveNor.image);
        if(!x.web_open(size))throw Error('Unsupported Smart image');
      }catch(e){x.web_close();throw e;}
      x.web_flash_reset_touched_pages?.();active=true;sequence=0;reply({generation:++generation});return;
    }
    if(!active||m.generation!==generation)throw Error('No matching session');
    if(m.op==='close'){liveNor?.close();x.web_close();active=false;reply({generation});return;}
    if(m.op!=='step'||!Number.isInteger(m.mask)||m.mask<0||m.mask>255||!Number.isInteger(m.us)||m.us<100||m.us>50000)throw Error('Invalid step');
    x.web_keys(m.mask);
    if(!x.web_run(m.us)){x.web_close();active=false;throw Error('Interpreter stopped');}
    const f=x.web_frame(),n=x.web_drain(),samples=x.web_pcm();
    const frame=f?new Uint16Array(x.memory.buffer,f,16384).slice():null;
    const pcm=m.muteTransfer?null:new Int16Array(x.memory.buffer,samples,n).slice();
    let savedNor=false,norSaveError=null;
    try{savedNor=await liveNor.sample(x,performance.now()/1000);}
    catch(e){norSaveError=String(e.message);}
    reply({savedNor,norSaveError,generation,sequence:sequence++,frame,pcm,displayBusy:x.web_display_busy?.()===1,cycles:x.sm_cycles().toString()},frame?(pcm?[frame.buffer,pcm.buffer]:[frame.buffer]):(pcm?[pcm.buffer]:[]));
  } catch(e){reply({error:e.message});} finally {busy=false;}
};
