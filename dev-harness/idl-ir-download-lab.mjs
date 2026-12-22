// One disposable iD L native IR meal acceptance target. No flash writer,
// guessed proprietary frames, cartridge action, or production integration.
import {parseColorDownloadContainer} from '../companion/devices/color-download-container.mjs';
import {runArchivedIrWasmFixture} from './ir-wasm-runner.mjs';
const isHash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const label=x=>typeof x==='string'&&Boolean(x.trim())&&x.length<=120;
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');

export async function reviewIdlIrMeal({fixture,download,archivedPeripheral}={}){
  const f=fixture&&{...fixture};
  if(!f||f.schema!=='idl-ir-meal-v1'||f.model!=='idl'||f.profile!=='idl-ccp1'||f.medium!=='ir-jpeg'||f.knownSourceModel!=='idl'||
    !isHash(f.firmwareSha256)||!isHash(f.downloadSha256)||!label(f.revision)||
    !label(f.nativeName)||!label(f.sourceLabel)||!label(f.recordId))
    throw Error('Require independently identified iD L firmware and one exact native IR meal JPEG fixture.');
  if(!(download instanceof Uint8Array)||download.length>16*1024*1024)throw Error('Missing or oversized iD L JPEG download.');
  const owned=download.slice(),record=parseColorDownloadContainer(owned,{model:'idl'});
  if(record.container!=='jpeg'||record.categoryOffset!==0x50||record.type!==0x81||record.category!==0x02||record.flag!==0x01||
     record.id!==f.recordId||record.usedFallback||record.trailingBytes!==0)
    throw Error('Expected the exact iD L known meal JPEG route; reject raw, original iD photo/movie/meal, other records and fallback framing.');
  if(await digest(owned)!==f.downloadSha256)throw Error('iD L JPEG does not match the reviewed download fingerprint.');
  const timing=await runArchivedIrWasmFixture(archivedPeripheral);
  return Object.freeze({fixture:Object.freeze(f),peripheralTiming:timing.passed,guestVerified:false,unlocks:false,
    status:'PINNED ARCHIVED TIMING / JPEG PREFLIGHT ONLY'});
}

export async function exerciseIdlIrMeal({fixture,download,archivedPeripheral,capture,receiver,signal,
  identify,observe,checkpoint,receive,reopen,rollback,dispose}={}){
  const ownedGuests=new Set(receiver?[receiver]:[]);
  const current=()=>{if(signal?.aborted)throw Error('iD L IR run canceled; discard the disposable guests.');};
  const call=async(fn,...args)=>{current();const value=await fn(...args);current();return value;};
  const allocate=async(fn,...args)=>{
    current();const result=await fn(...args),guest=fn===rollback?result?.guest:result;
    if(!guest||ownedGuests.has(guest))throw Error('Native restore requires an independent fresh receiver.');
    ownedGuests.add(guest);current();return result;
  };
  try{
    current();
    const bytes=download instanceof Uint8Array&&download.length<=16*1024*1024?download.slice():null;
    const c=capture&&{...capture};
    const {fixture:f}=await reviewIdlIrMeal({fixture,download:bytes,archivedPeripheral});current();
    if(!c||c.schema!=='idl-ir-receiver-review-v1'||c.medium!=='ir-jpeg'||c.knownSourceModel!=='idl'||!isHash(c.captureSha256)||
       c.firmwareSha256!==f.firmwareSha256||c.downloadSha256!==f.downloadSha256||c.revision!==f.revision||
       c.sourceLabel!==f.sourceLabel)
      throw Error('Require an independently captured matching native iD L receive session.');
    if(!receiver||![identify,observe,checkpoint,receive,reopen,rollback,dispose].every(fn=>typeof fn==='function'))
      throw Error('Native iD L receiver ABI and disposable callbacks are not supplied.');
    async function identity(guest){
      const id=await call(identify,guest);
      if(id?.model!=='idl'||id.profile!=='idl-ccp1'||id.firmwareSha256!==f.firmwareSha256||id.revision!==f.revision)
        throw Error('Wrong native iD L receiver or firmware.');
    }
    async function meal(guest,phase,count){
      const result=await call(observe,guest,phase);
      if(result?.menu!=='meal-list'||result.label!==f.nativeName||result.count!==count)
        throw Error('Review the exact native meal menu and expected count.');
    }
    await identity(receiver);await meal(receiver,'before',0);
    const baseline=await call(checkpoint,receiver,'baseline'),start=baseline?.sha256;
    if(!isHash(start))throw Error('Exact original native checkpoint is required.');
    const result=await call(receive,{receiver,capture:Object.freeze(c),download:bytes});
    if(result?.route!=='native-idl-ir'||
       result.captureSha256!==c.captureSha256||result.downloadSha256!==f.downloadSha256)
      throw Error('Native receiver did not attest to the exact IR session; no planner/flash substitution.');
    await meal(receiver,'received',1);
    const cold=await allocate(reopen,receiver);
    await identity(cold);await meal(cold,'cold-reload',1);
    const displaced=await call(checkpoint,cold,'displaced'),end=displaced?.sha256;
    if(!isHash(end)||end===start)throw Error('Distinct displaced native checkpoint is required.');
    const undo=await allocate(rollback,{baseline,displaced,cold});
    if(undo.appliedSha256!==start||undo.retainedDisplacedSha256!==end)throw Error('Exact rollback and displaced checkpoint retention required.');
    await identity(undo.guest);await meal(undo.guest,'rolled-back',0);
    return Object.freeze({model:'idl',revision:f.revision,status:'REQUIRES INDEPENDENT RETAIL REVIEW',
      guestVerified:false,unlocks:false});
  }finally{if(typeof dispose==='function')await dispose([...ownedGuests]);}
}
