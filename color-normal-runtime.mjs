export const COLOR_MODELS=Object.freeze({id:11,idl:12,ps:13,fouruplus:14,pluscolor:15});
export const normalColorModel=model=>Object.hasOwn(COLOR_MODELS,model);
const size=id=>id===15?0x400000:0x800000;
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
let compiled;
export async function createNormalColorCore(model,rom,{module}={}){
  const id=COLOR_MODELS[model],n=size(id);
  if(!normalColorModel(model)||!(rom instanceof Uint8Array)||rom.length!==n)throw Error('Wrong firmware size for this color model');
  const digest=await sha(rom);
  module??=await (compiled??=fetch(new URL('./normal-color/color-core.wasm',import.meta.url))
    .then(r=>{if(!r.ok)throw Error('Color clock core could not load');return r.arrayBuffer();})
    .then(b=>WebAssembly.compile(b)).catch(e=>{compiled=null;throw e;}));
  const {exports:w}=await WebAssembly.instantiate(module,{});
  w._initialize?.();
  const mem=()=>new Uint8Array(w.memory.buffer);
  mem().set(rom,w.color_rom());mem().set(digest,w.color_digest());
  if(!w.color_open(id,n))throw Error('Color clock core could not boot this local firmware');
  let legacy=false;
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
