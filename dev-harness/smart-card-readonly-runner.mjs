// Separate generated-only read audit: no mount/input API, external media,
// normal firmware, guessed activation, or program/erase success.
import {nativeByteLength} from './native-byte-length.mjs';
import {instantiateSmartCardLab} from './smart-card-browser-runtime.mjs?v=native-companion-owned-2';
export const SMART_READ_AUDIT_SHA256='4cb1c364d5594c42e7dfbb947b938f9433fc200213dfc1516b06f5e811fce566';
export async function runSmartReadOnlyGenerated(bytes){
 const n=nativeByteLength(bytes);if(n<1||n>2*1024*1024)throw Error('Exact generated read-only audit required.');
 const owned=new Uint8Array(bytes),digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',owned)),x=>x.toString(16).padStart(2,'0')).join('');
 if(digest!==SMART_READ_AUDIT_SHA256)throw Error('Exact active-assert Smart read-only audit pin mismatch.');
 const module=await WebAssembly.compile(owned),exports=WebAssembly.Module.exports(module);
 if(exports.map(e=>e.name).sort().join(',')!==['_initialize','memory','web_fixture_card_readonly_generated'].join(','))throw Error('Unexpected generated read-only audit ABI.');
 const {exports:e}=await instantiateSmartCardLab(module);
 if(e.web_fixture_card_readonly_generated()!==1)throw Error('Native read-only audit failed.');
 if(e.web_fixture_card_readonly_generated()!==0)throw Error('Quarantined audit was reused.');
 return Object.freeze({stamp:'SYNTHETIC TEST ONLY',model:'smart',readCommandsVerified:true,programAttemptQuarantined:true,internalNorUnchanged:true,retailMedia:false,guestVerified:false,unlocks:false});
}
