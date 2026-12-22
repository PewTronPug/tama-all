// Distinct P's fixture admission; neither path has an approved native bridge.
// JPEG signatures and opaque media metadata are not guest protocol acceptance.
export const PS_WIRE_PATHS=Object.freeze({
 ir:Object.freeze({adapterId:'ps-station-ir',medium:'ir-jpeg',nativeEndpoint:false,locked:true,fixture:'P’s-specific stock IR download + native receiver capture, menu acceptance and reload.'}),
 pierce:Object.freeze({adapterId:'ps-deco-pierce-spi',medium:'pierce-flash',nativeEndpoint:false,locked:true,fixture:'Separately authorized Deco Pierce media and real slot/power/SPI receiver fixture, replacement and reload.'})
});
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
const jpegStart=b=>b.length>=2&&b[0]===255&&b[1]===216;
const jpegEnd=b=>b.some((v,i)=>i>1&&v===255&&b[i+1]===217);
export async function inspectPsWireArtifact(expectedAction,input){
 const path=PS_WIRE_PATHS[expectedAction];
 if(!Object.hasOwn(PS_WIRE_PATHS,expectedAction)||input?.deviceId!=='ps'||input.profile!=='ps-ccp1'||input.action!==expectedAction||input.medium!==path.medium)throw Error('Locked: P’s IR and Deco Pierce are separate hardware paths.');
 const bytes=input.bytes;
 if(!(bytes instanceof Uint8Array)||bytes.byteLength<4||bytes.byteLength>1024*1024)throw Error('Locked: invalid or oversized diagnostic artifact.');
 if(expectedAction==='ir'&&(!jpegStart(bytes)||!jpegEnd(bytes)))throw Error('Locked: IR requires a compatible JPEG container; cartridge media is not an IR download.');
 if(expectedAction==='pierce'&&jpegStart(bytes))throw Error('Locked: a JPEG IR download is not Deco Pierce slot media.');
 // Opaque Pierce metadata and JPEG markers are never a verified content format.
 return Object.freeze({deviceId:'ps',profile:'ps-ccp1',action:expectedAction,adapterId:path.adapterId,medium:path.medium,bytes:bytes.byteLength,sha256:await digest(bytes),
  mode:'diagnostic-preview',acceptedByGuest:false,persistedAfterReload:false,locked:true,formatProof:expectedAction==='ir'?'JPEG signature only; embedded IR record unverified':'Opaque media fingerprint only; slot format unverified',fixture:path.fixture});
}
export async function requirePsWireLock(input){
 const action=input?.action;
 if(!Object.hasOwn(PS_WIRE_PATHS,action))throw Error('Locked: select P’s IR download or Deco Pierce slot separately.');
 if(input?.bytes!==undefined)await inspectPsWireArtifact(action,input);
 throw Error('Locked: '+PS_WIRE_PATHS[action].fixture);
}
