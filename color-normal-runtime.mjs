export const COLOR_MODELS=Object.freeze({id:11,idl:12,ps:13,fouruplus:14,pluscolor:15});
export const normalColorModel=model=>Object.hasOwn(COLOR_MODELS,model);
const size=id=>id===15?0x400000:0x800000;
const PLUS_BANK_BYTES=0x400000, PLUS_MIRROR_MIN=0x7f0000;
// Accept a raw Plus Color bank or a near-full 8 MiB acquisition of the same
// 4 MiB bank twice. A short mirrored tail may omit only erased bytes.
export function normalizePlusColorRom(rom){
  if(!(rom instanceof Uint8Array))throw Error('Could not read the Plus Color firmware as a local binary file.');
  if(rom.length===PLUS_BANK_BYTES)return rom; // Preserve existing raw input behavior.
  if(rom.length<PLUS_MIRROR_MIN||rom.length>PLUS_BANK_BYTES*2)
    throw Error(`Plus Color needs a raw 4 MiB BIN or a verified mirror. This file has ${rom.length.toLocaleString('en-US')} bytes.`);
  const prefix=rom.length-PLUS_BANK_BYTES;
  for(let i=0;i<prefix;i++)if(rom[PLUS_BANK_BYTES+i]!==rom[i])
    throw Error('The larger Plus Color file is not an exact mirror of one 4 MiB bank.');
  for(let i=prefix;i<PLUS_BANK_BYTES;i++)if(rom[i]!==0xff)
    throw Error('The mirror omits non-erased data. Use the complete raw Plus Color BIN.');
  const bank=rom.subarray(0,PLUS_BANK_BYTES);
  const reset=new DataView(bank.buffer,bank.byteOffset,bank.byteLength).getUint32(0,true);
  if((reset&1)!==0||reset<0x00c00000||reset>=0x01000000)
    throw Error('This file does not have a valid Plus Color boot layout. Select the raw Plus Color dump or a complete English-patched Plus Color BIN.');
  return bank;
}
const chars=new TextDecoder('utf-8',{fatal:true});
const sha=async b=>new Uint8Array(await crypto.subtle.digest('SHA-256',b));
export const isNormalColorCheckpoint=b=>b?.byteLength>=4&&String.fromCharCode(...new Uint8Array(b.buffer??b,b.byteOffset??0,4))==='CCP1';
function unpackLegacy(input,romSize,digest){
  if(input[0]!==123||input.byteLength>4*(romSize+8)+4096)throw Error('Not a supported local color save');
  let row;try{row=JSON.parse(chars.decode(input));}catch{throw Error('Invalid color save');}
  if(!row||Object.keys(row).sort().join(',')!=='core,payload,rom,version'||row.core!=='Tama'||row.version!==1||
     !Array.isArray(row.rom)||row.rom.length!==32||!row.rom.every((x,i)=>x===digest[i])||
     !Array.isArray(row.payload)||row.payload.length!==romSize+8)throw Error('Color save does not match this exact local firmware');
  const flash=new Uint8Array(romSize);
  for(let i=0;i<row.payload.length;i++){
    const x=row.payload[i];if(!Number.isInteger(x)||x<0||x>255)throw Error('Invalid color flash data');
    if(i<romSize)flash[i]=x;
  }
  return flash; // final 8 bytes are the old runtime's total us, never an RTC anchor
}
const compiledByFile=new Map();
function localColorModule(model){
  const relative=model==='fouruplus'?'./normal-color/fouruplus-core.wasm':'./normal-color/color-core.wasm';
  let ready=compiledByFile.get(relative);
  if(!ready){
    ready=fetch(new URL(relative,import.meta.url))
      .then(r=>{if(!r.ok)throw Error('Color clock core could not load');return r.arrayBuffer();})
      .then(bytes=>WebAssembly.compile(bytes))
      .catch(error=>{compiledByFile.delete(relative);throw error;});
    compiledByFile.set(relative,ready);
  }
  return ready;
}
export async function createNormalColorCore(model,rom,{module}={}){
  const id=COLOR_MODELS[model],n=size(id);
  if(!normalColorModel(model)||!(rom instanceof Uint8Array))throw Error('Wrong firmware size for this color model');
  if(model!=='pluscolor'&&rom.length!==n)throw Error('Wrong firmware size for this color model');
  if(model==='pluscolor'&&rom.length!==PLUS_BANK_BYTES&&(rom.length<PLUS_MIRROR_MIN||rom.length>PLUS_BANK_BYTES*2))
    throw Error(`Plus Color needs a raw 4 MiB BIN or a verified mirror. This file has ${rom.length.toLocaleString('en-US')} bytes.`);
  // Digest and native boot must consume the same private snapshot, including
  // the full acquired mirror identity for Plus Color. Never borrow caller data
  // across asynchronous hashing, compilation, or instantiation.
  const identityRom=new Uint8Array(rom);
  rom=identityRom;
  if(model==='pluscolor')rom=normalizePlusColorRom(rom);
  if(!normalColorModel(model)||!(rom instanceof Uint8Array)||rom.length!==n)throw Error('Wrong firmware size for this color model');
  // Keep exact selected firmware identity for existing browser save records.
  const digest=await sha(identityRom);
  module??=await localColorModule(model);
  const {exports:w}=await WebAssembly.instantiate(module,{});
  w._initialize?.();
  const mem=()=>new Uint8Array(w.memory.buffer);
  mem().set(rom,w.color_rom());mem().set(digest,w.color_digest());
  if(!w.color_open(id,n))throw Error('Color clock core could not boot this local firmware');
  let legacy=false,restoreAttempted=false;
  return {
    width:()=>128,height:()=>128,
    frame(){const p=w.color_frame();return mem().slice(p,p+65536);},
    audio_hz:()=>w.color_sound(),rtc_seconds:()=>w.color_clock(),
    execution_cycles:()=>Number(w.color_cycles()),program_counter:()=>w.color_pc(),
    input(mask){w.color_keys(mask);},
    care_signals(){const c=w.color_care();return [c&1?'hungry':'',c&2?'bored':'',c&4?'sick':'',c&8?'attention':''].filter(Boolean).join(',');},
    tick(us){
      if(!Number.isSafeInteger(us)||us<0)throw Error('Invalid clock time');
      for(let left=us;left>0;){const step=Math.min(8000,left);if(!w.color_tick(step))throw Error('Color core stopped. The prior save is unchanged.');left-=step;}
    },
    capture(){const len=w.color_save(),p=w.color_blob();return len?mem().slice(p,p+len):null;},
    save(){const bytes=this.capture();if(!bytes)throw Error('Set the in-game clock, release buttons, or wait for native activity to finish before saving.');return bytes;},
    restore(bytes){
      // The native delta restore overwrites listed sectors; it does not clear
      // changed sectors omitted by a later full snapshot. Always restore only
      // once into a fresh instance, and discard a candidate after any failure.
      if(restoreAttempted)throw Error('Restore requires a fresh Color game instance.');
      restoreAttempted=true;
      if(!(bytes instanceof Uint8Array)||!bytes.length)throw Error('Invalid color save');
      const full=isNormalColorCheckpoint(bytes), payload=full?bytes:unpackLegacy(bytes,n,digest);
      if(payload.length>w.color_max())throw Error('Invalid color save length');
      mem().set(payload,w.color_blob());
      if(!(full?w.color_restore(payload.length):w.color_import_legacy(payload.length)))
        throw Error('Color save rejected. The original is unchanged.');
      legacy=!full;
    },
    restoredLegacy:()=>legacy,
    free(){}
  };
}
