import {createT7BrowserCore} from './t7-local/t7-browser-core.mjs';
export const t7NormalModel=model=>model==='tamago'||model==='friends';
const T7_HEAD=36, T7_EEPROM=4098,T7_LIVE=2398;
const tag=[84,55,80,49], SIZE=T7_HEAD+T7_EEPROM+T7_LIVE;
const asBytes=v=>v instanceof Uint8Array?v:v instanceof ArrayBuffer?new Uint8Array(v):null;
export function isT7Full(value){
 const v=asBytes(value);
 return v?.length===SIZE&&tag.every((b,i)=>v[i]===b);
}
const sum=async v=>new Uint8Array(await crypto.subtle.digest('SHA-256',v));
const hex=v=>Array.from(v,b=>b.toString(16).padStart(2,'0')).join('');
let compiled;
async function module(){
 compiled??=fetch(new URL('./t7-local/t7-local.wasm',import.meta.url)).then(async r=>{
   if(!r.ok)throw Error('T7 runtime unavailable.');
   return WebAssembly.compile(await r.arrayBuffer());
 }).catch(e=>{compiled=undefined;throw e;});
 return compiled;
}
const byteArray=(v,len)=>Array.isArray(v)&&v.length===len&&v.every(b=>Number.isInteger(b)&&b>=0&&b<=255);
function oldBattery(value,hash){
 const data=asBytes(value);
 if(!data||data.length>17000)throw Error('Invalid T7 battery save.');
 const row=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data));
 if(row?.version!==1||row.core!=='T7'||!byteArray(row.rom,32)||hex(row.rom)!==hash||
    !byteArray(row.payload,T7_EEPROM+8))throw Error('T7 battery identity or format does not match.');
 // The trailing eight-byte tally does not encode machine/RTC state.
 return Uint8Array.from(row.payload.slice(0,T7_EEPROM));
}
export async function createNormalT7Core(rom,bytes,value){
 if(!globalThis.isSecureContext)throw Error('Open Tama All on a secure connection to use this device.');
 const {model,hash:expectedHash}=rom??{};
 if(!t7NormalModel(model)||!(bytes instanceof Uint8Array)||bytes.length!==(model==='tamago'?655360:786432))
   throw Error('The local T7 firmware does not match the save slot.');
 // One coherent request across digest, module loading and the fresh File
 // constructor; do not let a caller mutate bytes, metadata or restore input.
 bytes=new Uint8Array(bytes);
 if(value!=null){
   const state=asBytes(value);
   if(!state||state.length>17000)throw Error('Invalid T7 battery save.');
   value=new Uint8Array(state);
 }
 const hash=hex(await sum(bytes));
 if(hash!==expectedHash)throw Error('The local T7 firmware does not match the save slot.');
 const inputs={id:model==='tamago'?11:12,bytes,wasm:await module()};
 if(value==null)return createT7BrowserCore(inputs);
 if(isT7Full(value))return createT7BrowserCore({...inputs,checkpoint:asBytes(value)});
 const backup=oldBattery(value,hash);
 // A battery-only restore is a new native boot with the existing EEPROM.
 // Build a separate cold pair; no attempt to recreate missed wall time.
 const fresh=await createT7BrowserCore(inputs);
 try{
   const cold=await fresh.save();
   cold.set(backup,T7_HEAD);
   cold.set(await sum(cold.subarray(T7_HEAD)),4);
   return await createT7BrowserCore({...inputs,checkpoint:cold});
 }finally{fresh.free();}
}
