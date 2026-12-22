import {comparePartyCapWindows,runPairedPartyWindows} from './pix-party-paired-windows.mjs';
// Private native CAP contrast, not a scanner, receiver, or publisher.
import {openPixPartyTamacube} from './pix-party-tamacube-candidate.mjs';
import {nativeByteLength} from './native-byte-length.mjs';
const labels=['Idle / no camera','Normal photography (operator label)','QR scan menu (operator label)','Native return / cancel'];
const isHash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
export {comparePartyCapWindows};
export function validatePartyOpticalPlan(plan){
 if(!Array.isArray(plan)||plan.length!==labels.length)throw Error("Require four independently reviewed windows.");
 const apply=[];
 const signatures=new Set();
 for(let i=0;i<plan.length;i++){
  const p=plan[i];
  if(p?.label!==labels[i]||!isHash(p.frameSha256)||!Array.isArray(p.masks)||p.masks.length<1||p.masks.length>120||
     !p.masks.every(m=>Number.isInteger(m)&&m>=0&&m<=15)||p.masks.at(-1)!==0||(i>0&&!p.masks.some(Boolean))||
     (signatures.has(p.frameSha256)&&!(i===3&&p.frameSha256===apply[0].frameSha256)))
   throw Error('Require distinct reviewed LCD cues and bounded released controls.');
  signatures.add(p.frameSha256);apply.push({label:p.label,frameSha256:p.frameSha256,masks:[...p.masks]});
 }
 return apply;
}
export async function observePartyOpticalWindows({binary,firmware,firmwareSha256,revision,authorized,plan,signal}={}){
 if(authorized!==true||nativeByteLength(firmware)!==0x800000||!isHash(firmwareSha256))throw Error("Require authorized exact local Party firmware.");
 const live=()=>{if(signal?.aborted)throw Error("Party observation canceled.");};
 const apply=validatePartyOpticalPlan(plan);
 let a,b;
 try{
  live();const args={binary,firmware,firmwareSha256,revision,authorized};
  const next=openPixPartyTamacube(args),control=openPixPartyTamacube(args);
  const both=await Promise.allSettled([next,control]);a=both[0].value;b=both[1].value;
  if(!a||!b)throw (both.find(x=>x.status==='rejected')?.reason??Error('Cannot open independent guests.'));
  live();
  const traces=await runPairedPartyWindows(a,b,apply,live);
  live();return {exactWindows:traces.length,eventCounts:traces.map(t=>t.count),
   idleVsScan:comparePartyCapWindows(traces[0],traces[2]),photoVsScan:comparePartyCapWindows(traces[1],traces[2]),
   scanVsCancel:comparePartyCapWindows(traces[2],traces[3]),guestVerified:false,nativeOpticalTransfer:false,unlocks:false};
 }finally{a?.close();b?.close();}
}
