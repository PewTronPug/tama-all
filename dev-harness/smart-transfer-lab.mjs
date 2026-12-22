// Two separate Smart stock acceptance contracts. Do not pass internal NOR as
// card media or treat archived card timing as a Station receiver.
import {runArchivedSmartCardWasmFixture} from './smart-card-wasm-runner.mjs';
const PACK='sweets-friends-bandai-01-2567';
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const text=x=>typeof x==='string'&&!!x.trim()&&x.length<=128;
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');

async function exercise(path,{fixture,capture,firmware,artifact,cardWasm,receiver,signal,confirmReplacement,
 identify,probeSlot,observe,checkpoint,receive,reopen,rollback,dispose}={}){
 const card=path==='tamasma-card',f=fixture&&{...fixture},c=capture&&{...capture};
 const guests=new Set(receiver?[receiver]:[]);
 const guard=()=>{if(signal?.aborted)throw Error('Smart transfer canceled; discard isolated guests.');};
 const call=async(fn,...args)=>{guard();const value=await fn(...args);guard();return value;};
 const alloc=async(fn,...args)=>{
   guard();const result=await fn(...args),guest=fn===rollback?result?.guest:result;
   if(!guest||guests.has(guest))throw Error('Cold reload and rollback require separate Smart guests.');
   guests.add(guest);guard();return result;
 };
 try{
   guard();
   const media=card?'removable-card':'station';
   if(!f||f.schema!=='smart-native-transfer-v1'||f.model!=='smart'||f.path!==path||f.media!==media||
      (card?f.pack!==PACK:!text(f.stationSource))||!hash(f.firmwareSha256)||!hash(f.artifactSha256)||
      !text(f.edition)||!text(f.revision)||!text(f.nativeMenu)||!text(f.nativeItem))
     throw Error('Exact Smart edition and separate Card/Station fixture required; internal NOR is not a card.');
   if(!(firmware instanceof Uint8Array)||firmware.length!==0x1000000||!(artifact instanceof Uint8Array)||
      (card?artifact.length!==0x20000:artifact.length<4||artifact.length>0x100000))
     throw Error('Exact Smart firmware and correctly sized removable card or opaque Station capture required.');
   const rom=firmware.slice(),data=artifact.slice();
   const [fw,source,timing]=await Promise.all([digest(rom),digest(data),card?runArchivedSmartCardWasmFixture(cardWasm):null]);
   guard();
   if(fw!==f.firmwareSha256||source!==f.artifactSha256||card&&timing?.deviceFamily!=='archived Smart removable card SPI')
     throw Error('Measured Smart firmware/media identity mismatch.');
   if(!c||c.schema!==(card?'smart-removable-card-capture-v1':'smart-station-native-capture-v1')||c.path!==path||
      c.media!==media||c.firmwareSha256!==fw||c.artifactSha256!==source||c.edition!==f.edition||c.revision!==f.revision||
      !hash(c.captureSha256)||!text(c.observedTransport)||c.observedTransport==='unverified'||
      (card?c.pack!==PACK:c.stationSource!==f.stationSource||c.captureSha256!==source))
     throw Error('Separate exact physical Card or Station measurement required.');
   if(!receiver||![identify,observe,checkpoint,receive,reopen,rollback,dispose,...(card?[probeSlot]:[])].every(fn=>typeof fn==='function'))
     throw Error('Native Smart receiver adapter and isolated callbacks required.');
   async function identity(g){
     const i=await call(identify,g);
     if(i?.model!=='smart'||i.firmwareSha256!==fw||i.edition!==f.edition||i.revision!==f.revision)
       throw Error('Wrong exact Smart guest identity.');
   }
   async function item(g,phase,count){
     const v=await call(observe,g,phase);
     if(v?.menu!==f.nativeMenu||v.item!==f.nativeItem||v.count!==count||
        card&&count===1&&v.activePack!==PACK)throw Error('Native Smart item/menu/pack observation differs.');
   }
   async function saved(g,phase){
     const cp=await call(checkpoint,g,phase);
     if(cp?.firmwareSha256!==fw||cp?.fixedFormat!=='smart-native-checkpoint'||
        !(cp.bytes instanceof Uint8Array)||!cp.bytes.length||cp.bytes.length>32*1024*1024)
       throw Error('Require an exact native Smart checkpoint, not removable media.');
     const bytes=cp.bytes.slice(),sha256=await digest(bytes);guard();return {bytes,sha256};
   }
   await identity(receiver);await item(receiver,'before',0);
   let slot;
   const readSlot=async g=>Object.freeze({...await call(probeSlot,g)});
   if(card){
     slot=await readSlot(receiver);
     if(slot.nativeSlotObserved!==true||slot.bus!=='removable-card'||
        !['empty','occupied'].includes(slot.state)||!text(slot.revision)||slot.activePetDependsOnMedia!==false||
        slot.state==='occupied'&&(!hash(slot.occupiedSha256)||slot.occupiedSha256===source))
       throw Error('Unknown or active-pet-dependent slot cannot accept replacement.');
     if(slot.state==='occupied'&&(typeof confirmReplacement!=='function'||await call(confirmReplacement,slot)!==true))
       throw Error('Explicit reviewed occupied replacement confirmation is required.');
   }
   const baseline=await saved(receiver,'baseline'),before=baseline.sha256;
   if(card){
     const current=await readSlot(receiver);
     if(['nativeSlotObserved','bus','state','revision','activePetDependsOnMedia','occupiedSha256'].some(k=>slot[k]!==current[k]))
       throw Error('Native card slot changed before transfer.');
   }
   const ack=await call(receive,{receiver,artifact:data,capture:Object.freeze(c),slotRevision:slot?.revision});
   if(ack?.path!==path||ack.route!==(card?'native-smart-card-slot':'native-smart-station')||ack.captureSha256!==c.captureSha256||
      ack.artifactSha256!==source||card&&(ack.slotRevision!==slot.revision||ack.detectedPack!==PACK))
     throw Error('No matching native acknowledgment for this exact Smart path.');
   if(card){
     const detected=await readSlot(receiver);
     if(detected.nativeSlotObserved!==true||detected.bus!=='removable-card'||detected.detectedMediaSha256!==source||
        detected.detectedPack!==PACK||detected.revision===slot.revision)
       throw Error('Native slot did not independently detect the exact reviewed card.');
   }
   await item(receiver,'received',1);
   const cold=await alloc(reopen,receiver);
   await identity(cold);await item(cold,'cold-reload',1);
   const displaced=await saved(cold,'displaced'),after=displaced.sha256;
   if(after===before)throw Error('Require exact distinct displaced native Smart state.');
   const undo=await alloc(rollback,{baseline,displaced,cold,originalSlot:slot});
   if(undo.appliedSha256!==before||undo.retainedDisplacedSha256!==after)throw Error('Rollback must retain displaced native Smart state.');
   await identity(undo.guest);await item(undo.guest,'rolled-back',0);
   if((await saved(undo.guest,'rolled-back')).sha256!==before)throw Error('Fresh native rollback state differs from exact baseline.');
   if(card){
     const restored=await readSlot(undo.guest);
     if(restored.nativeSlotObserved!==true||restored.bus!=='removable-card'||restored.state!==slot.state||restored.occupiedSha256!==slot.occupiedSha256)
       throw Error('Exact original native slot had not been restored.');
   }
   return Object.freeze({path,model:'smart',status:'REQUIRES INDEPENDENT RETAIL REVIEW',guestVerified:false,unlocks:false});
 }finally{if(typeof dispose==='function')await dispose([...guests]);}
}
export const exerciseTamaSmaCard=options=>exercise('tamasma-card',options);
export const exerciseSmartStation=options=>exercise('smart-station',options);
