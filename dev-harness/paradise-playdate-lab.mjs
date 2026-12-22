// Private Paradise-to-Paradise acceptance harness. No protocol guesses,
// networking, firmware loading, or publication. Only same-edition test pairs
// are admitted here; that does not claim that other pairs are incompatible.
import {openParadiseGiftCable,PARADISE_GIFT_EDITIONS} from './paradise-gift-lab.mjs';

const hash=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const roles=['host','visitor'];
const observations=['event','relationship','evolution'];
function fixtureScope(value){
  if(!value||!PARADISE_GIFT_EDITIONS.includes(value.edition)||typeof value.revision!=='string'||
    !value.revision.trim()||!hash(value.sha256))throw Error('Require exact Paradise edition/revision and local firmware identity.');
  return {edition:value.edition,revision:value.revision,sha256:value.sha256};
}

export async function exerciseParadisePlaydate({host,visitor,fixtures,signal,identify,observe,
  nativePlaydate,snapshot,reopen,rollback,dispose}={}){
  const original={host,visitor}, all=new Set([host,visitor].filter(Boolean));
  const loaded={}, restored={};
  let cable;
  const current=()=>{if(signal?.aborted)throw Error('Playdate canceled; discard disposable guests.');};
  const call=async(fn,...args)=>{current();const result=await fn(...args);current();return result;};
  const readObservation=async(...args)=>structuredClone(await call(observe,...args));
  async function allocate(fn,...args){
    current();
    const result=await fn(...args),guest=fn===rollback?result?.guest:result;
    if(!guest||all.has(guest))throw Error('Native reload/rollback must open a distinct disposable guest.');
    all.add(guest);current();return result;
  }
  try{
    if(!host||!visitor||host===visitor||![identify,observe,nativePlaydate,snapshot,reopen,rollback,dispose].every(fn=>typeof fn==='function'))
      throw Error('Require two independent guests and native playdate observation callbacks.');
    const scope={host:fixtureScope(fixtures?.host),visitor:fixtureScope(fixtures?.visitor)};
    if(scope.host.edition!==scope.visitor.edition)throw Error('Use the same exact Paradise edition for this fixture, not a mixed-edition pairing.');
    async function identity(guest,role){
      const id=await call(identify,guest,role),s=scope[role];
      if(id?.role!==role||id.model!=='paradise'||id.edition!==s.edition||id.revision!==s.revision||id.sha256!==s.sha256)
        throw Error('Wrong Paradise guest role or firmware identity.');
    }
    const before={}, baseline={}, post={}, displaced={};
    for(const role of roles){
      await identity(original[role],role);
      before[role]=await readObservation(original[role],role,'before');
      if(before[role]?.screen!=='link-ready'||before[role].role!==role)
        throw Error('Both native Link menus must independently show the appointed role and readiness.');
      baseline[role]=await call(snapshot,original[role],role,'baseline');
      if(!hash(baseline[role]?.sha256))throw Error('Exact original checkpoint required for both players.');
    }
    const baselineHashes=Object.fromEntries(roles.map(role=>[role,baseline[role].sha256]));
    cable=openParadiseGiftCable(host,visitor,{requireNativeQuiet:true});
    await call(nativePlaydate,{host,visitor,step:n=>{current();return cable.step(n);}});
    const {rounds,labBytes:hostBytes,paradiseBytes:visitorBytes}=cable.report();
    if(!hostBytes||!visitorBytes)throw Error('Playdate did not exchange traffic in both directions.');
    const quiet=cable.sealQuiet();cable.close();
    for(const role of roles){
      post[role]=await readObservation(original[role],role,'completed');
      if(post[role]?.screen!=='idle'||post[role].role!==role||
        !observations.includes(post[role].evidenceKind)||post[role].evidenceKind!==before[role].evidenceKind||
        !['transient','native'].includes(post[role].persistence)||typeof post[role].value!=='string'||
        !post[role].value||post[role].value===before[role].value)
        throw Error('Both guests must return to native idle with a real changed observation supported by that firmware.');
      loaded[role]=await allocate(reopen,original[role],role);
      await identity(loaded[role],role);
      const cold=await readObservation(loaded[role],role,'cold-reload');
      // Transient playdate events may have no persisted representation. Require
      // an explicit native held-state observation, not an invented persistent event.
      if(cold?.role!==role||cold.screen!=='idle'||cold.evidenceKind!==post[role].evidenceKind||
        cold.value!==(post[role].persistence==='transient'?before[role].value:post[role].value))
        throw Error('Native cold reload did not match the declared persisted/transient evidence.');
      displaced[role]=await call(snapshot,loaded[role],role,'displaced');
      if(!hash(displaced[role]?.sha256)||post[role].persistence==='native'&&displaced[role].sha256===baselineHashes[role])
        throw Error('Missing displaced native checkpoint or unchanged persisted state.');
      const displacedHash=displaced[role].sha256;
      const undo=await allocate(rollback,{role,baseline:baseline[role],displaced:displaced[role],loaded:loaded[role]});
      restored[role]=undo.guest;
      if(undo.appliedSha256!==baselineHashes[role]||undo.retainedDisplacedSha256!==displacedHash)
        throw Error('Rollback must apply the exact baseline and retain the displaced checkpoint.');
      await identity(restored[role],role);
      const reverted=await readObservation(restored[role],role,'rolled-back');
      if(reverted?.role!==role||reverted.value!==before[role].value||reverted.evidenceKind!==post[role].evidenceKind)
        throw Error('Native rollback observation differs from the original baseline.');
    }
    return Object.freeze({edition:scope.host.edition,rounds,hostBytes,visitorBytes,quiet,
      status:'REQUIRES INDEPENDENT RETAIL REVIEW',guestVerified:false,unlocks:false});
  }finally{
    try{cable?.close();}finally{if(typeof dispose==='function')await dispose([...all]);}
  }
}
