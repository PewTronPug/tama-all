// Exact standard iD only. No iD L/P's reuse, no flash plan, no IR protocol
// guesses and no substitutions for photo dress/background/movie.
import {parseColorDownloadContainer} from '../companion/devices/color-download-container.mjs';
import {createNormalColorCore} from '../color-normal-runtime.mjs';
const colorPin='bd99a799e84153f5589c63892b9657226664823e7ec6e4b32d697681ade31df8';
const hash=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const label=x=>typeof x==='string'&&!!x.trim()&&x.length<=128;
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');

export async function verifyIdGeometry(firmware,colorWasm,firmwareSha256){
  if(!(firmware instanceof Uint8Array)||firmware.length!==0x800000||
     !(colorWasm instanceof Uint8Array)||colorWasm.length>16*1024*1024)
    throw Error('The shipped iD core requires exact 8 MiB geometry and pinned WASM.');
  const rom=firmware.slice(),wasm=colorWasm.slice();
  if(await digest(rom)!==firmwareSha256||await digest(wasm)!==colorPin)
    throw Error('Measured iD fixture or native core identity mismatch.');
  const native=await createNormalColorCore('id',rom,{module:await WebAssembly.compile(wasm)});
  try{
    if(native.execution_cycles()!==0)throw Error('Geometry review must not advance the guest.');
  }finally{native.free();}
}
export async function reviewIdStandardIr({fixture,firmware,download,colorWasm}={}){
  const f=fixture&&{...fixture};
  if(!f||f.schema!=='id-standard-ir-meal-v1'||f.model!=='id'||f.variant!=='standard-id'||f.profile!=='id-ccp1'||
     !label(f.revision)||!label(f.sourceLabel)||!label(f.nativeName)||!hash(f.firmwareSha256)||!hash(f.downloadSha256))
    throw Error('Require exact standard iD firmware revision and reviewed IR JPEG meal; other models are separate.');
  if(!(firmware instanceof Uint8Array)||firmware.length!==0x800000)
    throw Error('The shipped iD core requires the exact 8 MiB geometry; do not mirror or normalize a 4 MiB image.');
  if(!(download instanceof Uint8Array)||download.length>16*1024*1024||
     !(colorWasm instanceof Uint8Array)||colorWasm.length>16*1024*1024)
    throw Error('Missing or oversized local fixture.');
  const jpeg=download.slice();
  const header=parseColorDownloadContainer(jpeg,{model:'id'});
  if(header.container!=='jpeg'||header.categoryOffset!==0x4f||header.type!==1||header.category!==1||
     header.flag!==1||header.id!==''||header.usedFallback||header.trailingBytes)
    throw Error('Not the standard iD meal route (0x01/0x01/0x01, empty ID); exclude photo, snack and foreign formats.');
  await verifyIdGeometry(firmware,colorWasm,f.firmwareSha256);
  if(await digest(jpeg)!==f.downloadSha256)throw Error('Measured iD download identity mismatch.');
  return Object.freeze({fixture:Object.freeze(f),nativeGeometry:true,guestVerified:false,unlocks:false,
    status:'SHIPPED iD GEOMETRY AND JPEG PREFLIGHT ONLY'});
}

export async function exerciseIdStandardIr({fixture,firmware,download,colorWasm,capture,receiver,signal,
  identify,observe,checkpoint,receive,reopen,rollback,dispose}={}){
  const guests=new Set(receiver?[receiver]:[]);
  const guard=()=>{if(signal?.aborted)throw Error('iD IR canceled; discard the disposable guest.');};
  const call=async(fn,...args)=>{guard();const value=await fn(...args);guard();return value;};
  const allocate=async(fn,...args)=>{
    guard();const result=await fn(...args),guest=fn===rollback?result?.guest:result;
    if(!guest||guests.has(guest))throw Error('Native reload and rollback each require a fresh iD core.');
    guests.add(guest);guard();return result;
  };
  try{
    guard();
    const copy=download instanceof Uint8Array&&download.length<=16*1024*1024?download.slice():null;
    const c=capture&&{...capture};
    const {fixture:f}=await reviewIdStandardIr({fixture,firmware,download:copy,colorWasm});guard();
    if(!c||c.schema!=='id-standard-ir-capture-v1'||c.profile!=='id-ccp1'||c.medium!=='ir-jpeg'||
       !hash(c.captureSha256)||c.firmwareSha256!==f.firmwareSha256||c.downloadSha256!==f.downloadSha256||
       c.revision!==f.revision||c.sourceLabel!==f.sourceLabel)
      throw Error('Require a separate exact original iD physical IR receiver capture, not iD L or internal flash placement.');
    if(!receiver||![identify,observe,checkpoint,receive,reopen,rollback,dispose].every(x=>typeof x==='function'))
      throw Error('The real stock-compatible iD native IR receiver adapter is required.');
    async function identity(g){
      const i=await call(identify,g);
      if(i?.model!=='id'||i.variant!=='standard-id'||i.profile!=='id-ccp1'||i.revision!==f.revision||i.firmwareSha256!==f.firmwareSha256)
        throw Error('Wrong native standard iD guest or firmware revision.');
    }
    async function meal(g,phase,count){
      const m=await call(observe,g,phase);
      if(m?.menu!=='restaurant-meals'||m.label!==f.nativeName||m.count!==count)
        throw Error('Exact native iD restaurant menu/meal observation did not match.');
    }
    await identity(receiver);await meal(receiver,'before',0);
    const base=await call(checkpoint,receiver,'baseline'),baseHash=base?.sha256;
    if(!hash(baseHash))throw Error('Missing exact baseline iD checkpoint.');
    const link=await call(receive,{receiver,download:copy,capture:Object.freeze(c)});
    if(link?.route!=='native-id-ir'||link.downloadSha256!==f.downloadSha256||link.captureSha256!==c.captureSha256)
      throw Error('No native iD IR receipt for the reviewed physical capture.');
    await meal(receiver,'received',1);
    const cold=await allocate(reopen,receiver);
    await identity(cold);await meal(cold,'cold-reload',1);
    const displaced=await call(checkpoint,cold,'displaced'),displacedHash=displaced?.sha256;
    if(!hash(displacedHash)||baseHash===displacedHash)throw Error('Require the exact distinct displaced checkpoint.');
    const undo=await allocate(rollback,{baseline:base,displaced,cold});
    if(undo.appliedSha256!==baseHash||undo.retainedDisplacedSha256!==displacedHash)
      throw Error('Rollback must restore original and preserve displaced checkpoint.');
    await identity(undo.guest);await meal(undo.guest,'rolled-back',0);
    return Object.freeze({model:'id',variant:'standard-id',revision:f.revision,guestVerified:false,
      unlocks:false,status:'REQUIRES INDEPENDENT RETAIL REVIEW'});
  }finally{if(typeof dispose==='function')await dispose([...guests]);}
}
