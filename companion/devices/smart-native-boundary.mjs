// Establishes diagnostic routing only. No card, station or internal NOR writes.
const route=(media,preview,blocked)=>Object.freeze({media,preview,blocked});
export const SMART_WIRE_PATHS=Object.freeze({
 'tamasma-card':route('removable-card','preview-card','replace-card'),
 'smart-station':route('station','preview-station','send-station'),
 'internal-nor':route('internal-nor','inspect-nor',null),
});
const lockFacts=()=>({cardBusVerified:false,slot:null,activePetDependency:null,replacementAllowed:false});
export function requireSmartWireLock(input){
 if(!input||input.model!=='smart'||typeof input.path!=='string'||!Object.hasOwn(SMART_WIRE_PATHS,input.path))
  throw new TypeError('Locked: choose the Smart model and a known diagnostic path.');
 const def=SMART_WIRE_PATHS[input.path];
 if(input.media!==def.media)throw new TypeError('Locked: Smart diagnostic media does not match this path; internal NOR is never a removable card.');
 if(def.blocked!==null&&input.action===def.blocked){
  if(input.path==='tamasma-card')throw Error('Locked: TamaSma replacement requires independent active-pet dependency evidence and native slot proof.');
  throw Error('Locked: Smart Station receive behavior is not verified.');
 }
 if(input.action!==def.preview)throw new TypeError('Locked: Smart diagnostic action does not match this path.');
 // Caller claims about dependency, slot or compatibility cannot grant admission.
 return Object.freeze({model:'smart',path:input.path,media:def.media,action:def.preview,mode:'read-only',nativeWriteAllowed:false,...lockFacts()});
}
const uint32=value=>Number.isInteger(value)&&value>=-0x80000000&&value<=0xffffffff ? value>>>0 : null;
function sample(exports,name,normalize){
 try{return typeof exports?.[name]==='function'?normalize(exports[name]()):null;}
 catch{return null;}
}
function cyclesString(value){
 if(typeof value==='bigint')return value>=0n?value.toString():null;
 return Number.isSafeInteger(value)&&value>=0?String(value):null;
}
export function readSmartCardBusDiagnostics(exports){
 const phase=sample(exports,'web_flash_phase',uint32);
 return Object.freeze({...lockFacts(),nativeWriteAllowed:false,cycles:sample(exports,'sm_cycles',cyclesString),internalNor:Object.freeze({
  phase,programming:phase===null?null:Boolean(phase&1),revision:sample(exports,'web_flash_revision',uint32),
 })});
}
