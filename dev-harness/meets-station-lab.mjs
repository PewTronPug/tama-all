// Station testing is not Studio installation. No hardware commands or guest
// writes are supplied here. The Studio planner runs on disposable byte copies.
import {parseMeetsRecord,planMeetsInstall} from '../meets-content.mjs';
import {supportedOnEdition} from '../star-trail/studio/supported.mjs';
const kindMenu=Object.freeze({accessory:'treasure-box-accessories'});
const hex=bytes=>Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
const hash=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const digest=async bytes=>hex(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes)));
const label=x=>typeof x==='string'&&Boolean(x.trim())&&x.length<=120;
function edition(firmwareSha256,expected){
  if(!hash(firmwareSha256))throw Error('A measured exact firmware SHA-256 is required.');
  const actual=supportedOnEdition(Uint8Array.from(firmwareSha256.match(/../g),x=>parseInt(x,16)));
  if(!actual||actual!==expected)throw Error('Unknown, mismatched or out-of-scope Meets / On edition.');
  return actual;
}
async function inspect({firmwareSha256,expectedEdition,manifest,record}={}){
  const selected=edition(firmwareSha256,expectedEdition);
  const m=manifest&&{...manifest};
  if(!m||m.schema!=='meets-station-accessory-v1'||m.targetEdition!==selected||m.targetFirmwareSha256!==firmwareSha256||
     m.kind!=='accessory'||!kindMenu[m.kind]||m.menu!==kindMenu[m.kind]||!label(m.nativeName)||!label(m.sourceItemLabel)||
     !hash(m.recordSha256))throw Error('Review an exact edition-scoped Station accessory manifest.');
  // Parser owns bytes before async hash; provenance is never inferred from a tag.
  const parsed=parseMeetsRecord(record);
  if(parsed.kind!==m.kind||parsed.id!==m.recordId||await digest(parsed.bytes)!==m.recordSha256)
    throw Error('Station accessory record fingerprint differs from the reviewed manifest.');
  return Object.freeze({m:Object.freeze(m),selected,parsed,firmwareSha256});
}

export async function planMeetsStationLocalCopy(options){
  const flash=options?.flash,state=options?.state;
  if(!(flash instanceof Uint8Array)||flash.length!==0x800000||!(state instanceof Uint8Array)||state.length!==0x80)
    throw Error('Require exact Studio flash/state views from an authorized disposable copy.');
  const editedFlash=flash.slice(),editedState=state.slice();
  const flashBefore=digest(editedFlash),stateBefore=digest(editedState);
  const {m,parsed,selected}=await inspect(options);
  const baseline=[await flashBefore,await stateBefore];
  const edit=planMeetsInstall(editedFlash,editedState,parsed,1);
  edit.apply();
  const installed=[await digest(editedFlash),await digest(editedState)];
  edit.rollback();
  const undone=[await digest(editedFlash),await digest(editedState)];
  if(baseline.some((x,i)=>x!==undone[i]))throw Error('The isolated Studio planner failed exact byte rollback.');
  return Object.freeze({edition:selected,recordSha256:m.recordSha256,menu:m.menu,editChanged:installed.some((x,i)=>x!==baseline[i]),
    rollbackExact:true,stationTransport:false,guestVerified:false,unlocks:false,status:'LOCAL STUDIO COPY ONLY'});
}

export async function exerciseMeetsStationDownload({firmwareSha256,expectedEdition,manifest,record,reviewedCapture,receiver,
  identify,observe,checkpoint,transfer,reopen,rollback,dispose,signal}={}){
  const guests=new Set(receiver?[receiver]:[]);
  const guard=()=>{if(signal?.aborted)throw Error('Station example canceled; discard the disposable receiver.');};
  const call=async(fn,...args)=>{guard();const value=await fn(...args);guard();return value;};
  const allocate=async(fn,...args)=>{
    guard();const value=await fn(...args),guest=fn===rollback?value?.guest:value;
    if(!guest||guests.has(guest))throw Error('Native cold reload and rollback each require a fresh disposable guest.');
    guests.add(guest);guard();return value;
  };
  try{
    const capture=reviewedCapture&&{...reviewedCapture};
    const {m,selected}=await inspect({firmwareSha256,expectedEdition,manifest,record});
    if(!capture||capture.schema!=='meets-station-capture-review-v1'||!hash(capture.captureSha256)||
       capture.targetFirmwareSha256!==firmwareSha256||capture.targetEdition!==selected||
       capture.recordSha256!==m.recordSha256||capture.sourceItemLabel!==m.sourceItemLabel||
       !label(capture.hardwareReference)||!label(capture.observedMedium)||capture.observedMedium==='unverified')
      throw Error('A separately reviewed exact physical Station source and matching download capture is required.');
    if(!receiver||![identify,observe,checkpoint,transfer,reopen,rollback,dispose].every(fn=>typeof fn==='function'))
      throw Error('A native Station receiver adapter and disposable acceptance callbacks are required.');
    async function identity(guest){
      const result=await call(identify,guest);
      if(result?.firmwareSha256!==firmwareSha256||result.edition!==selected||result.role!=='station-receiver')
        throw Error('Wrong native Meets / On receiver.');
    }
    async function witnessed(guest,phase,count){
      const item=await call(observe,guest,phase,m.menu,m.nativeName);
      if(item?.menu!==m.menu||item.name!==m.nativeName||item.count!==count)
        throw Error('Native accessory observation does not match the exact reviewed menu/item/count.');
    }
    await identity(receiver);await witnessed(receiver,'before',0);
    const baseline=await call(checkpoint,receiver,'baseline'),before=baseline?.sha256;
    if(!hash(before))throw Error('Exact native baseline required.');
    const transferEvidence=await call(transfer,{receiver,capture:Object.freeze(capture)});
    if(transferEvidence?.captureSha256!==capture.captureSha256||transferEvidence.route!=='native-station-receiver')
      throw Error('Native transfer must use the reviewed Station capture, not Studio flash installation.');
    await witnessed(receiver,'completed',1);
    const loaded=await allocate(reopen,receiver);
    await identity(loaded);await witnessed(loaded,'cold-reload',1);
    const displaced=await call(checkpoint,loaded,'displaced'),after=displaced?.sha256;
    if(!hash(after)||before===after)throw Error('Exact distinct native displaced checkpoint required.');
    const restored=await allocate(rollback,{baseline,displaced,loaded});
    if(restored.appliedSha256!==before||restored.retainedDisplacedSha256!==after)
      throw Error('Restore exact original checkpoint and retain displaced checkpoint.');
    await identity(restored.guest);await witnessed(restored.guest,'rolled-back',0);
    return Object.freeze({edition:selected,recordSha256:m.recordSha256,
      status:'REQUIRES INDEPENDENT RETAIL REVIEW',guestVerified:false,unlocks:false});
  }finally{if(typeof dispose==='function')await dispose([...guests]);}
}
