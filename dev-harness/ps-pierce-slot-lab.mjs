// P's removable Deco Pierce slot acceptance. Never uses the IR or CCP1
// flash-placement path. A genuine peer slot ABI is required, not fabricated.
const sku='bandai-love-melody-4543112781857000';
const validHash=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const text=x=>typeof x==='string'&&!!x.trim()&&x.length<=128;
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');

export async function exercisePsPierceSlot({fixture,media,capture,receiver,signal,confirmReplacement,
  identify,slotProbe,insert,observe,checkpoint,reopen,rollback,dispose}={}){
  const guests=new Set(receiver?[receiver]:[]);
  const guard=()=>{if(signal?.aborted)throw Error('Deco Pierce test canceled; discard disposable state.');};
  const call=async(fn,...args)=>{guard();const result=await fn(...args);guard();return result;};
  const alloc=async(fn,...args)=>{
    guard();const result=await fn(...args),g=fn===rollback?result?.guest:result;
    if(!g||guests.has(g))throw Error('Two independent cold/rollback guests are required.');
    guests.add(g);guard();return result;
  };
  try{
    guard();
    const f=fixture&&{...fixture},c=capture&&{...capture};
    if(!f||f.schema!=='ps-deco-pierce-love-melody-v1'||f.model!=='ps'||f.profile!=='ps-ccp1'||
       f.action!=='pierce-slot'||f.pack!==sku||!validHash(f.firmwareSha256)||!validHash(f.mediaSha256)||!text(f.revision))
      throw Error('Require exact authorized Love & Melody media and measured P’s revision.');
    if(!(media instanceof Uint8Array)||media.length<4||media.length>16*1024*1024)
      throw Error('Missing or oversized removable Pierce fixture.');
    const cartridge=media.slice();
    if((cartridge[0]===255&&cartridge[1]===216)||String.fromCharCode(...cartridge.subarray(0,4))==='CCP1')
      throw Error('IR JPEG and CCP1 saves are not removable Pierce media.');
    if(await digest(cartridge)!==f.mediaSha256)throw Error('Wrong reviewed Pierce media fingerprint.');guard();
    if(!c||c.schema!=='ps-pierce-slot-capture-v1'||c.action!=='pierce-slot'||c.pack!==sku||
       c.mediaSha256!==f.mediaSha256||c.firmwareSha256!==f.firmwareSha256||c.revision!==f.revision||
       !validHash(c.captureSha256)||!text(c.measuredBus)||c.measuredBus==='unverified')
      throw Error('A matching physical slot power/detect and cartridge bus capture is required.');
    if(!receiver||![identify,slotProbe,insert,observe,checkpoint,reopen,rollback,dispose].every(x=>typeof x==='function'))
      throw Error('A real P’s native slot adapter and dedicated disposable receiver are required.');
    async function identity(guest){
      const id=await call(identify,guest);
      if(id?.model!=='ps'||id.profile!=='ps-ccp1'||id.revision!==f.revision||id.firmwareSha256!==f.firmwareSha256)
        throw Error('Wrong P’s guest or revision for this Pierce fixture.');
    }
    const probe=async guest=>Object.freeze({...await call(slotProbe,guest)});
    const native=async(guest,phase)=>Object.freeze({...await call(observe,guest,phase)});
    const recognized=value=>value.detectedPack===sku&&value.cafeDestinationPresent===true;
    await identity(receiver);
    const initial=await probe(receiver);
    if(initial.busObserved!==true||initial.action!=='pierce-slot'||!['empty','occupied'].includes(initial.slot)||
       !text(initial.slotRevision)||initial.activePetDependsOnMedia!==false||
       initial.slot==='occupied'&&(!validHash(initial.insertedMediaSha256)||initial.insertedMediaSha256===f.mediaSha256))
      throw Error('Unknown or pet-dependent slot cannot be written or replaced.');
    if(initial.slot==='occupied'){
      if(typeof confirmReplacement!=='function'||await call(confirmReplacement,initial)!==true)
        throw Error('Explicit replacement confirmation is required for this disposable slot.');
    }
    const before=await native(receiver,'before');
    if(recognized(before)||before.cafeDestinationPresent!==false)throw Error('Use a baseline without the target native café destination.');
    const base=await call(checkpoint,receiver,'baseline'),beforeHash=base?.sha256;
    if(!validHash(beforeHash))throw Error('Missing exact native baseline checkpoint.');
    const now=await probe(receiver);
    if(['busObserved','action','slot','slotRevision','activePetDependsOnMedia','insertedMediaSha256'].some(key=>now[key]!==initial[key]))
      throw Error('Physical slot changed after review.');
    const activated=await call(insert,{receiver,cartridge,capture:Object.freeze(c),expectedSlotRevision:initial.slotRevision});
    if(activated?.route!=='native-ps-pierce-slot'||activated.captureSha256!==c.captureSha256||
       activated.mediaSha256!==f.mediaSha256||activated.revisionChecked!==initial.slotRevision)
      throw Error('No native removal/insertion acknowledgment for the reviewed slot.');
    const slotAfter=await probe(receiver);
    if(slotAfter.busObserved!==true||slotAfter.slot!=='occupied'||slotAfter.insertedMediaSha256!==f.mediaSha256||
       slotAfter.slotRevision===initial.slotRevision)
      throw Error('The new media was not independently detected in the native slot.');
    if(!recognized(await native(receiver,'activated')))throw Error('Native café destination was not observed after slot activation.');
    const loaded=await alloc(reopen,receiver);
    await identity(loaded);
    const coldSlot=await probe(loaded);
    if(coldSlot.busObserved!==true||coldSlot.action!=='pierce-slot'||coldSlot.slot!=='occupied'||
       coldSlot.insertedMediaSha256!==f.mediaSha256||!recognized(await native(loaded,'cold-reload')))throw Error('Pierce slot activation and café destination did not persist in the native reopen workflow.');
    const displaced=await call(checkpoint,loaded,'displaced'),afterHash=displaced?.sha256;
    if(!validHash(afterHash)||afterHash===beforeHash)throw Error('Missing exact distinct displaced save.');
    const undo=await alloc(rollback,{baseline:base,displaced,loaded,initialSlot:initial});
    if(undo.appliedSha256!==beforeHash||undo.retainedDisplacedSha256!==afterHash)throw Error('Exact rollback and displaced checkpoint retention required.');
    await identity(undo.guest);
    const original=await probe(undo.guest),restored=await native(undo.guest,'rolled-back');
    if(original.busObserved!==true||original.action!=='pierce-slot'||original.slot!==initial.slot||original.insertedMediaSha256!==initial.insertedMediaSha256||
       restored.cafeDestinationPresent!==false||recognized(restored))
      throw Error('Native original slot/media and destination were not restored.');
    return Object.freeze({model:'ps',pack:sku,revision:f.revision,status:'REQUIRES INDEPENDENT RETAIL REVIEW',
      guestVerified:false,unlocks:false});
  }finally{if(typeof dispose==='function')await dispose([...guests]);}
}
