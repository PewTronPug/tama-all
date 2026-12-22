// Original Friends only. Measurement transport is an opaque lab timeline,
// never an invented RF/IR/FeliCa encoding or physical caller substitute.
import {createT7BrowserCore} from '../t7-local/t7-browser-core.mjs';
const pin='76fe744b1f016c693c880d9e3596cd7da7d5998366bce067ef4567c90e83f9cf';
const roles=['sender','recipient'];
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const label=x=>typeof x==='string'&&!!x.trim()&&x.length<=128;
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');

export async function reviewFriendsBumpTrace({traceFile,review}={}){
 const r=review&&{...review};
 if(!r||r.schema!=='friends-bump-physical-review-v1'||r.route!=='original-friends-native-bump'||
    r.action!=='jewelry-gift'||!hash(r.traceSha256)||!label(r.captureReference)||
    !(traceFile instanceof Uint8Array)||!traceFile.length||traceFile.length>1024*1024)
   throw Error('Require the reviewed original Friends physical Bump trace.');
 const data=traceFile.slice();
 if(await digest(data)!==r.traceSha256)throw Error('Friends measurement fingerprint mismatch.');
 const trace=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data));
 if(trace?.schema!=='friends-bump-lab-timeline-v1'||trace.clock!=='measured-microseconds'||
    !Array.isArray(trace.spans)||trace.spans.length<2||trace.spans.length>2048)
   throw Error('Require bounded physical capture windows, not assumed RF frames.');
 let end=-1,seen=new Set();
 const spans=trace.spans.map(s=>{
   if(!s||!roles.includes(s.role)||!Number.isSafeInteger(s.start)||!Number.isSafeInteger(s.stop)||
      s.start<0||s.start<end||s.stop<=s.start||s.stop>60_000_000||
      !Number.isInteger(s.bytes)||s.bytes<1||s.bytes>65536||!hash(s.segmentSha256))
     throw Error('Invalid ambiguous/out-of-order measured capture window.');
   end=s.stop;seen.add(s.role);
   return Object.freeze({role:s.role,start:s.start,stop:s.stop,bytes:s.bytes,segmentSha256:s.segmentSha256});
 });
 if(seen.size!==2)throw Error('Both exact original Friends peers must be observed.');
 return Object.freeze({traceSha256:r.traceSha256,spans:Object.freeze(spans),framingVerified:false,
   guestVerified:false,unlocks:false,status:'OPAQUE TIMING REVIEW ONLY'});
}

export async function exerciseFriendsBumpGift({sender,recipient,fixtures,review,traceFile,t7Wasm,signal,
 identify,observe,checkpoint,exchange,reopen,rollback,dispose}={}){
 const original={sender,recipient},guests=new Set([sender,recipient].filter(Boolean));
 const guard=()=>{if(signal?.aborted)throw Error('Bump canceled; discard all isolated Friends copies.');};
 const call=async(fn,...args)=>{guard();const value=await fn(...args);guard();return value;};
 const allocate=async(fn,...args)=>{
   guard();const result=await fn(...args),guest=fn===rollback?result?.guest:result;
   if(!guest||guests.has(guest))throw Error('Cold reload or rollback requires separate native Friends instances.');
   guests.add(guest);guard();return result;
 };
 try{
   guard();
   if(!sender||!recipient||sender===recipient||![identify,observe,checkpoint,exchange,reopen,rollback,dispose].every(x=>typeof x==='function')||
      !(t7Wasm instanceof Uint8Array)||t7Wasm.length>8*1024*1024)throw Error('Two independent native Friends guests and pinned T7 ABI are required.');
   const wasmBytes=t7Wasm.slice(),r=review&&{...review},approved={};
   for(const role of roles){
     const f=fixtures?.[role];
     if(f?.model!=='friends'||f.variant!=='original-friends'||f.format!=='T7P1'||!hash(f.firmwareSha256)||
        !label(f.revision)||!(f.firmware instanceof Uint8Array)||f.firmware.length!==786432)
       throw Error('Require explicit original Friends firmware/edition; Dream Town and Tama-Go are separate.');
     approved[role]={firmware:f.firmware.slice(),identity:f.firmwareSha256,revision:f.revision};
   }
   if(r?.senderFirmwareSha256!==approved.sender.identity||r?.recipientFirmwareSha256!==approved.recipient.identity||
      r.senderRevision!==approved.sender.revision||r.recipientRevision!==approved.recipient.revision||!label(r.jewelry)||
      !Number.isInteger(r.senderBefore)||r.senderBefore<1||!Number.isInteger(r.senderAfter)||r.senderAfter<0)
     throw Error('Exact physical capture must bind both firmware roles and independently observed jewelry.');
   const [timing,wasmHash,sourceHash,targetHash]=await Promise.all([reviewFriendsBumpTrace({traceFile,review:r}),digest(wasmBytes),
     digest(approved.sender.firmware),digest(approved.recipient.firmware)]);guard();
   if(wasmHash!==pin||sourceHash!==approved.sender.identity||targetHash!==approved.recipient.identity)
     throw Error('Native T7/stock firmware identity mismatch.');
   const wasm=await WebAssembly.compile(wasmBytes);guard();
   async function identity(g,role){
     const id=await call(identify,g,role),a=approved[role];
     if(id?.model!=='friends'||id.variant!=='original-friends'||id.role!==role||id.firmwareSha256!==a.identity||id.revision!==a.revision)
       throw Error('Wrong native Friends peer role or edition.');
   }
   async function snapshot(g,role,phase){
     const cp=await call(checkpoint,g,role,phase),a=approved[role];
     if(cp?.format!=='T7P1'||cp?.firmwareSha256!==a.identity||!(cp.bytes instanceof Uint8Array)||cp.bytes.length!==6532)
       throw Error('A full same-model native T7P1 checkpoint is required.');
     const bytes=cp.bytes.slice();
     const verifier=await createT7BrowserCore({id:12,bytes:a.firmware,wasm,checkpoint:bytes});
     try{
       const recaptured=await verifier.save();guard();
       if(!recaptured.every((b,i)=>b===bytes[i])||recaptured.length!==bytes.length)
         throw Error('Friends checkpoint did not recapture exactly.');
     }finally{verifier.free();}
     const sha256=await digest(bytes);guard();return {bytes,sha256};
   }
   async function item(g,role,phase,count){
     const o=await call(observe,g,role,phase);
     if(o?.menu!=='jewelry-box'||o.jewelry!==r.jewelry||o.count!==count||phase==='received'&&o.nativeGiftReceipt!==true)
       throw Error('Exact native Friends receipt/Jewelry Box observation did not match.');
   }
   const base={},baseHash={},cold={},post={},counts={sender:r.senderAfter,recipient:1};
   for(const role of roles){
     await identity(original[role],role);
     await item(original[role],role,'before',role==='sender'?r.senderBefore:0);
     base[role]=await snapshot(original[role],role,'baseline');baseHash[role]=base[role].sha256;
   }
   const result=await call(exchange,{sender,recipient,measurement:timing,review:Object.freeze(r)});
   if(result?.route!=='native-friends-bump'||result.traceSha256!==timing.traceSha256||result.quietAfter!==true)
     throw Error('No exact real native Bump route and stop acknowledgment (not Tama-Go IR or 4U NFC).');
   for(const role of roles){
     await item(original[role],role,'received',counts[role]);
     cold[role]=await allocate(reopen,original[role],role);
     await identity(cold[role],role);await item(cold[role],role,'cold-reload',counts[role]);
     post[role]=await snapshot(cold[role],role,'displaced');
     const displacedHash=post[role].sha256;
     if(role==='recipient'&&displacedHash===baseHash[role])throw Error('Receiver native checkpoint did not change.');
     const undone=await allocate(rollback,{baseline:base[role],displaced:post[role],cold:cold[role],role});
     if(undone.appliedSha256!==baseHash[role]||undone.retainedDisplacedSha256!==displacedHash)
       throw Error('Preserve displaced and restore the exact original native state.');
     await identity(undone.guest,role);
     await item(undone.guest,role,'rolled-back',role==='sender'?r.senderBefore:0);
     if((await snapshot(undone.guest,role,'rolled-back')).sha256!==baseHash[role])
       throw Error('Friends native rollback recapture was not exact.');
   }
   return Object.freeze({model:'friends',variant:'original-friends',action:'jewelry-gift',guestVerified:false,
     unlocks:false,status:'REQUIRES INDEPENDENT RETAIL REVIEW'});
 }finally{if(typeof dispose==='function')await dispose([...guests]);}
}
