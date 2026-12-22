const URL_WASM = new URL('./fouru-clock-local.wasm', import.meta.url);
let compiled;
export function isFouruClockCheckpoint(state) {
  const b=state instanceof Uint8Array ? state : new Uint8Array(state ?? 0);
  return b.length>=4 && b[0]===52 && b[1]===85 && b[2]===81 && b[3]===49;
}
const LEGACY_FLASH_BYTES=0x800000;
const LEGACY_ENVELOPE_MAX=(LEGACY_FLASH_BYTES+8)*4+4096;
function decodeLegacyFouru(blob,digest) {
 if(blob.byteLength===LEGACY_FLASH_BYTES)return blob;
 if(blob[0]!==123||blob.byteLength>LEGACY_ENVELOPE_MAX)throw Error('Invalid legacy 4U save');
 let row;
 try{row=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(blob));}
 catch{throw Error('Invalid legacy 4U save');}
 if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).sort().join(',')!=='core,payload,rom,version'||
    row.version!==1||row.core!=='Tama'||!Array.isArray(row.rom)||row.rom.length!==32||
    !row.rom.every((v,i)=>v===digest[i])||!Array.isArray(row.payload)||row.payload.length!==LEGACY_FLASH_BYTES+8)
   throw Error('Legacy 4U save does not match this ROM or format');
 const flash=new Uint8Array(LEGACY_FLASH_BYTES);
 for(let i=0;i<row.payload.length;i++){
  const v=row.payload[i]; if(!Number.isInteger(v)||v<0||v>255)throw Error('Invalid legacy 4U save payload');
  if(i<LEGACY_FLASH_BYTES)flash[i]=v;
 }
 // Legacy footer records elapsed emulation microseconds, not native RTC or RAM.
 // Only the old flash is restorable. The original envelope is retained separately.
 return flash;
}


export async function createFouruClockCore(bytes, {loadModule} = {}) {
  if (!(bytes instanceof Uint8Array) || bytes.length!==0x800000) throw Error('Expected an 8 MiB 4U ROM');
  // Keep native boot media bound to the exact bytes hashed before any await.
  bytes=new Uint8Array(bytes);
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  const module = loadModule ? await loadModule() : await (compiled ??= fetch(URL_WASM)
    .then(r=>{if(!r.ok)throw Error('4U clock core could not load');return r.arrayBuffer();})
    .then(x=>WebAssembly.compile(x)).catch(e=>{compiled=null;throw e;}));
  const entry=await WebAssembly.instantiate(module,{wasi_snapshot_preview1:{
    proc_exit(status){throw Error('4U core terminated ('+status+')');},
    fd_write(){return 8;}, fd_close(){return 8;}, fd_seek(){return 8;}, fd_fdstat_get(){return 8;}
  }});
  const w=entry.exports; w._initialize?.();
  const memory=()=>new Uint8Array(w.memory.buffer);
  memory().set(bytes,w.fouru_rom_input());
  memory().set(digest,w.fouru_sha_input());
  if(!w.fouru_open()) throw Error('4U clock core failed to start');
  let tickOnly=false;
  return {
    width:()=>128,height:()=>128,frame(){const p=w.fouru_frame();return memory().slice(p,p+65536);},
    tick(us){ if(!Number.isSafeInteger(us)||us<0||us>1000000)throw RangeError('Invalid 4U tick'); w.fouru_tick(us); },
    input(mask){w.fouru_keys(mask);}, audio_hz:()=>w.fouru_sound(),
    care_signals(){const n=w.fouru_care();return [n&1?'hungry':'',n&2?'bored':'',n&4?'sick':'',n&8?'attention':''].filter(Boolean).join(',');},
    save(){const n=w.fouru_save();if(!n)throw Error('4U could not take a safe checkpoint just now. The existing save was kept.');const p=w.fouru_snap_io();return memory().slice(p,p+n);},
    restore(b){ if(!(b instanceof Uint8Array))throw Error('Invalid 4U checkpoint');
      const full=isFouruClockCheckpoint(b),payload=full?b:decodeLegacyFouru(b,digest);
      if(payload.length>w.fouru_max_snap())throw Error('Invalid 4U checkpoint');
      memory().set(payload,w.fouru_snap_io());
      if(!(full?w.fouru_restore(payload.length):w.fouru_restore_legacy(payload.length)))throw Error('4U checkpoint rejected');tickOnly=full; },
    restoredFullClock:()=>tickOnly, clock_probe:()=>w.fouru_clock(), execution_cycles:()=>Number(w.fouru_cycles()),
    free(){ /* Each core owns its WASM instance, reclaimed on release. */ }
  };
}
