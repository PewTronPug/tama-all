import {inspectPsWireArtifact,requirePsWireLock} from '../companion/devices/ps-native-boundary.mjs';
export async function runPsSyntheticBoundaryTests(){
 const ir={deviceId:'ps',profile:'ps-ccp1',action:'ir',medium:'ir-jpeg',bytes:Uint8Array.of(255,216,1,2,255,217)};
 const card={deviceId:'ps',profile:'ps-ccp1',action:'pierce',medium:'pierce-flash',bytes:Uint8Array.of(1,2,3,4)};
 const checks=[];const stamp='SYNTHETIC TEST ONLY';
 for(const [check,run] of [['IR fixture to Pierce',()=>inspectPsWireArtifact('pierce',ir)],['Pierce fixture to IR',()=>inspectPsWireArtifact('ir',card)],['JPEG bytes relabelled Pierce',()=>inspectPsWireArtifact('pierce',{...card,bytes:ir.bytes})],['Opaque bytes relabelled IR',()=>inspectPsWireArtifact('ir',{...ir,bytes:card.bytes})],['Wrong model',()=>inspectPsWireArtifact('ir',{...ir,deviceId:'idl'})],['Wrong profile',()=>inspectPsWireArtifact('pierce',{...card,profile:'id-ccp1'})],['Truncated JPEG',()=>inspectPsWireArtifact('ir',{...ir,bytes:Uint8Array.of(255,216,7,7)})],['IR claimed verified',()=>requirePsWireLock({...ir,verified:true})],['Pierce claimed verified',()=>requirePsWireLock({...card,verified:true})]]){let passed=false;try{await run();}catch(e){passed=/Locked/.test(e.message);}checks.push({check,passed,stamp});}
 const a=await inspectPsWireArtifact('ir',ir),b=await inspectPsWireArtifact('pierce',card);
 checks.push({check:'Distinct metadata receipts stay locked, no guest writes',passed:a.adapterId!==b.adapterId&&a.locked&&b.locked&&!a.acceptedByGuest&&!b.acceptedByGuest,stamp});
 return {stamp,device:'ps',unlocks:false,passed:checks.every(x=>x.passed),checks};
}
