// Plus Color's own GPIO IR acceptance. No invented packet format, UART, NFC,
// flash installer or Home Deka code interpreted as a native transport.
import {runArchivedPlusColorGpioWasmFixture} from './plus-color-gpio-wasm-runner.mjs';
import {exportCompanionGameCheckpoint} from '../companion/game-checkpoint-export.mjs';
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const label=x=>typeof x==='string'&&!!x.trim()&&x.length<=128;
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');

export async function reviewPlusColorIr({fixture,firmware,physicalTrace,gpioWasm}={}){
 const f=fixture&&{...fixture};
 if(!f||f.schema!=='plus-color-ir-fixture-v1'||f.model!=='pluscolor'||f.profile!=='pluscolor-ccp1'||
    f.medium!=='gpio-ir'||!hash(f.firmwareSha256)||!hash(f.traceSha256)||!label(f.revision)||
    !label(f.sourceLabel)||!label(f.nativeMenu)||!label(f.nativeEntry))
   throw Error('Exact Plus Color GPIO IR and local manufacturer/physical source fixture required.');
 if(!(firmware instanceof Uint8Array)||firmware.length!==0x400000||!(physicalTrace instanceof Uint8Array)||
    physicalTrace.length<4||physicalTrace.length>16*1024*1024)
   throw Error('Require the exact raw 4 MiB Plus Color bank and opaque original receiver trace.');
 const rom=firmware.slice(),trace=physicalTrace.slice();
 const [fw,ir,timing]=await Promise.all([digest(rom),digest(trace),runArchivedPlusColorGpioWasmFixture(gpioWasm)]);
 if(fw!==f.firmwareSha256||ir!==f.traceSha256)throw Error('Plus Color firmware or physical trace fingerprint changed.');
 return Object.freeze({fixture:Object.freeze(f),timing:timing.passed,gpioBit:timing.gpioBit,guestVerified:false,
   unlocks:false,status:'ARCHIVED GPIO PULSE TIMING ONLY'});
}

export async function exercisePlusColorIr(options={}){
 const {receiver,capture,identify,observe,checkpoint,receive,reopen,rollback,dispose,signal}=options;
 const guests=new Set(receiver?[receiver]:[]);
 const guard=()=>{if(signal?.aborted)throw Error('Plus Color IR canceled; discard disposable guests.');};
 const call=async(fn,...args)=>{guard();const value=await fn(...args);guard();return value;};
 const allocate=async(fn,...args)=>{
   guard();const result=await fn(...args),guest=fn===rollback?result?.guest:result;
   if(!guest||guests.has(guest))throw Error('Original Plus Color native verification needs fresh guests.');
   guests.add(guest);guard();return result;
 };
 try{
   guard();
   const c=capture&&{...capture};
   const rom=options.firmware instanceof Uint8Array&&options.firmware.length===0x400000?options.firmware.slice():null;
   const raw=options.physicalTrace instanceof Uint8Array&&options.physicalTrace.length<=16*1024*1024?options.physicalTrace.slice():null;
   const {fixture:f}=await reviewPlusColorIr({...options,firmware:rom,physicalTrace:raw});guard();
   if(!c||c.schema!=='plus-color-native-gpio-ir-review-v1'||c.medium!=='gpio-ir'||c.sourceLabel!==f.sourceLabel||
      c.firmwareSha256!==f.firmwareSha256||c.traceSha256!==f.traceSha256||c.revision!==f.revision||
      c.nativeMenu!==f.nativeMenu||c.nativeEntry!==f.nativeEntry)
     throw Error('Require a measured matching native Plus Color GPIO receive capture, never a serial/IR JPEG or code.');
   if(!receiver||![identify,observe,checkpoint,receive,reopen,rollback,dispose].every(fn=>typeof fn==='function'))
     throw Error('Real native Plus Color GPIO receive adapter and disposable callbacks required.');
   async function identity(g){
     const i=await call(identify,g);
     if(i?.model!=='pluscolor'||i.profile!=='pluscolor-ccp1'||i.firmwareSha256!==f.firmwareSha256||i.revision!==f.revision)
       throw Error('Wrong exact native Plus Color guest.');
   }
   async function state(g,phase){
     const cp=await call(checkpoint,g,phase);
     if(!(cp?.bytes instanceof Uint8Array)||cp.bytes.length>16*1024*1024)throw Error('Require native Plus Color CCP1 checkpoint.');
     const bytes=cp.bytes.slice(),selected={id:'plus-color-disposable',hash:f.firmwareSha256,rom,model:'pluscolor',name:'Plus Color'};
     let exact=false;
     await exportCompanionGameCheckpoint({rom:selected,which:'pluscolor',isCurrent:()=>!signal?.aborted,
       load:async id=>({id,model:'pluscolor',romHash:f.firmwareSha256,state:bytes}),
       isFull:b=>b instanceof Uint8Array,deliver:result=>{
         const v=new Uint8Array(result);exact=v.length===bytes.length&&v.every((n,i)=>n===bytes[i]);
       }});
     guard();
     if(!exact)throw Error('Native 4MiB Plus Color CCP1 checkpoint was not admitted.');
     const sha256=await digest(bytes);guard();return {bytes,sha256};
   }
   async function evidence(g,phase,count){
     const n=await call(observe,g,phase);
     if(n?.menu!==f.nativeMenu||n.entry!==f.nativeEntry||n.count!==count)
       throw Error('Measured native Plus Color menu result did not match.');
   }
   await identity(receiver);await evidence(receiver,'before',0);
   const baseline=await state(receiver,'baseline'),before=baseline.sha256;
   const transferred=await call(receive,{receiver,capture:Object.freeze(c),physicalTrace:raw});
   if(transferred?.route!=='native-plus-color-gpio-ir'||transferred.traceSha256!==f.traceSha256)
     throw Error('Not a measured native Plus Color GPIO receive acknowledgment.');
   await evidence(receiver,'received',1);
   const cold=await allocate(reopen,receiver);await identity(cold);await evidence(cold,'cold-reload',1);
   const displaced=await state(cold,'displaced'),after=displaced.sha256;
   if(after===before)throw Error('Require distinct exact displaced native checkpoint.');
   const undo=await allocate(rollback,{baseline,displaced,cold});
   if(undo.appliedSha256!==before||undo.retainedDisplacedSha256!==after)
     throw Error('Require exact rollback and preservation of displaced save.');
   await identity(undo.guest);await evidence(undo.guest,'rolled-back',0);
   if((await state(undo.guest,'rolled-back')).sha256!==before)throw Error('Exact native rollback recapture did not match.');
   return Object.freeze({model:'pluscolor',guestVerified:false,unlocks:false,status:'REQUIRES INDEPENDENT RETAIL REVIEW'});
 }finally{if(typeof dispose==='function')await dispose([...guests]);}
}
