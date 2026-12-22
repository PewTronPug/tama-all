// 4U+ only. Tiny archived PN512 register subset is not RF/FeliCa.
import {runArchivedFouruPlusPn512WasmFixture} from './fouruplus-pn512-wasm-runner.mjs';
import {admitNfcCheckpointFixture} from './nfc-fixture-boundary.mjs';
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const label=x=>typeof x==='string'&&!!x.trim()&&x.length<=128;
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');

export async function reviewFouruPlusTouchCard({fixture,firmware,trace,pn512Wasm}={}){
  const f=fixture&&{...fixture};
  if(!f||f.schema!=='fouruplus-touch-card-v1'||f.model!=='fouruplus'||f.profile!=='fouruplus-ccp1'||f.format!=='CCP1'||!label(f.pack)||!label(f.packSource)||
     !hash(f.firmwareSha256)||!hash(f.traceSha256)||!label(f.revision)||!label(f.nativeMenu)||!label(f.nativeItem))
    throw Error('Exact 4U+ CCP1 Touch Card fixture required; original 4U is separate.');
  if(!(firmware instanceof Uint8Array)||firmware.length!==0x800000||
     !(trace instanceof Uint8Array)||trace.length<4||trace.length>16*1024*1024)
    throw Error('Missing exact local firmware or bounded independently reviewed opaque card capture.');
  const rom=firmware.slice(),raw=trace.slice();
  const [firmwareSha256,traceSha256,timing]=await Promise.all([digest(rom),digest(raw),runArchivedFouruPlusPn512WasmFixture(pn512Wasm)]);
  if(firmwareSha256!==f.firmwareSha256||traceSha256!==f.traceSha256)throw Error('4U+ firmware/capture fingerprint mismatch.');
  return Object.freeze({fixture:Object.freeze(f),timing:timing.passed,rfVerified:false,
    guestVerified:false,unlocks:false,status:'4U+ ARCHIVED PN512 HOST UART TIMING ONLY'});
}

export async function exerciseFouruPlusTouchCard(options={}){
  const {receiver,capture,authorizeDisposable,identify,observe,checkpoint,receive,reopen,rollback,dispose,signal}=options;
  const guests=new Set(receiver?[receiver]:[]);
  const guard=()=>{if(signal?.aborted)throw Error('4U+ NFC canceled; discard disposable guests.');};
  const call=async(fn,...args)=>{guard();const result=await fn(...args);guard();return result;};
  const alloc=async(fn,...args)=>{
    guard();const result=await fn(...args),guest=fn===rollback?result?.guest:result;
    if(!guest||guests.has(guest))throw Error('Require a distinct native 4U+ reload/rollback instance.');
    guests.add(guest);guard();return result;
  };
  try{
    guard();
    const rom=options.firmware instanceof Uint8Array&&options.firmware.length===0x800000?options.firmware.slice():null;
    const trace=options.trace instanceof Uint8Array&&options.trace.length<=16*1024*1024?options.trace.slice():null;
    const c=capture&&{...capture};
    const {fixture:f}=await reviewFouruPlusTouchCard({...options,firmware:rom,trace});guard();
    if(authorizeDisposable!==true||!c||c.schema!=='fouruplus-touch-card-physical-review-v1'||c.model!=='fouruplus'||
       c.profile!=='fouruplus-ccp1'||c.pack!==f.pack||c.packSource!==f.packSource||c.revision!==f.revision||c.firmwareSha256!==f.firmwareSha256||
       c.traceSha256!==f.traceSha256||c.nativeMenu!==f.nativeMenu||c.nativeItem!==f.nativeItem||
       c.observedMedium!=='native-fouruplus-nfc'||!label(c.hardwareReference))
      throw Error('Require independently reviewed, native 4U+ physical card capture; no generated NFCID/APDU.');
    if(!receiver||![identify,observe,checkpoint,receive,reopen,rollback,dispose].every(x=>typeof x==='function'))
      throw Error('Real 4U+ NFC peer endpoint and isolated guest callbacks required.');
    async function identity(guest){
      const i=await call(identify,guest);
      if(i?.model!=='fouruplus'||i.profile!=='fouruplus-ccp1'||i.format!=='CCP1'||i.firmwareSha256!==f.firmwareSha256||i.revision!==f.revision)
        throw Error('Wrong 4U+ firmware/receiver.');
    }
    async function nativeCheckpoint(guest,phase){
      const result=await call(checkpoint,guest,phase);
      if(!(result?.bytes instanceof Uint8Array)||result.bytes.length>16*1024*1024)throw Error('Expected a full native CCP1 checkpoint.');
      const bytes=result.bytes.slice();
      await admitNfcCheckpointFixture({expectedModel:'fouruplus',approvedIdentity:{model:'fouruplus',sha256:f.firmwareSha256},
        firmware:rom,checkpoint:bytes,fixtureMode:'authorized-stock-diagnostic',authorized:true});
      guard();const sha256=await digest(bytes);guard();
      return {bytes,sha256};
    }
    async function item(g,phase,count){
      const o=await call(observe,g,phase);
      if(o?.menu!==f.nativeMenu||o.item!==f.nativeItem||o.count!==count)
        throw Error('Unexpected native 4U+ item/menu observation.');
    }
    await identity(receiver);await item(receiver,'before',0);
    const baseline=await nativeCheckpoint(receiver,'baseline'),before=baseline.sha256;
    const transfer=await call(receive,{receiver,trace,capture:Object.freeze(c)});
    if(transfer?.route!=='native-fouruplus-nfc'||transfer.traceSha256!==f.traceSha256)
      throw Error('No matching native 4U+ NFC receiver acknowledgment.');
    await item(receiver,'received',1);
    const cold=await alloc(reopen,receiver);
    await identity(cold);await item(cold,'cold-reload',1);
    const displaced=await nativeCheckpoint(cold,'displaced'),after=displaced.sha256;
    if(before===after)throw Error('The exact displaced native checkpoint must be distinct.');
    const undo=await alloc(rollback,{baseline,displaced,cold});
    if(undo.appliedSha256!==before||undo.retainedDisplacedSha256!==after)throw Error('Restore exact original and retain displaced native checkpoint.');
    await identity(undo.guest);await item(undo.guest,'rolled-back',0);
    const restored=await nativeCheckpoint(undo.guest,'rolled-back');
    if(restored.sha256!==before)throw Error('Fresh native rollback did not recapture exact original CCP1.');
    return Object.freeze({model:'fouruplus',format:'CCP1',status:'REQUIRES INDEPENDENT RETAIL REVIEW',
      guestVerified:false,unlocks:false});
  }finally{if(typeof dispose==='function')await dispose([...guests]);}
}
