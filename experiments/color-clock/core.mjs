export const models={
  11:['Tamagotchi iD',0x800000],12:['Tamagotchi iD L',0x800000],
  13:['Tamagotchi P’s',0x800000],14:['Tamagotchi 4U+',0x800000],
  15:['Tamagotchi Plus Color',0x400000]
};
let wasm;
export async function loadCore(id,rom,module){
  if(!(rom instanceof Uint8Array)||rom.length!==models[id]?.[1])throw Error('Wrong firmware size for this model.');
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',rom));
  if(!module)module=await(wasm??=fetch(new URL('./color-core.wasm',import.meta.url))
    .then(r=>{if(!r.ok)throw Error('The clock core could not load.');return r.arrayBuffer();})
    .then(WebAssembly.compile).catch(e=>{wasm=null;throw e;}));
  const imports={wasi_snapshot_preview1:{proc_exit(n){throw Error('The emulator stopped ('+n+').');},
    fd_write(){return 8;},fd_close(){return 8;},fd_seek(){return 8;},fd_fdstat_get(){return 8;}}};
  const {exports:w}=await WebAssembly.instantiate(module,imports);
  w._initialize?.();
  const memory=()=>new Uint8Array(w.memory.buffer);
  memory().set(rom,w.color_rom());memory().set(hash,w.color_digest());
  if(!w.color_open(id,rom.length))throw Error('Could not open this firmware for the selected model.');
  const hex=Array.from(hash,x=>x.toString(16).padStart(2,'0')).join('');
  return {key:id+':'+hex,clock:()=>w.color_clock(),sound:()=>w.color_sound(),input:(x)=>w.color_keys(x),
    tick(us){if(!Number.isInteger(us)||us<0||us>32000||!w.color_tick(us))throw Error('The emulator stopped. The last checkpoint is unchanged.');},
    draw(into){const p=w.color_frame();into.set(memory().subarray(p,p+65536));},
    capture(){const size=w.color_save(),p=w.color_blob();return size?memory().slice(p,p+size):null;},
    restore(bytes){if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>w.color_max())throw Error('The test checkpoint has the wrong format.');
      memory().set(bytes,w.color_blob());if(!w.color_restore(bytes.length))throw Error('The test checkpoint was rejected. It has not been changed.');}
  };
}
