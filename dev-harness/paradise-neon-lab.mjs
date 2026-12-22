// Two separate Neon-only native acceptance contracts over the pinned private
// Link Room UART runtime. Human observations are never release certification.
import {openParadiseGiftCable} from './paradise-gift-lab.mjs';
const roles=['mylab','neon'];
const isHash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const label=x=>typeof x==='string'&&Boolean(x.trim());
function opened(value,role){
  if(!value||!isHash(value.sha256)||!label(value.revision)||
     value.edition!==(role==='neon'?'neon-planets':'my-lab'))
    throw Error('Require measured My Lab and exact Neon Planets revision fixtures.');
  return Object.freeze({edition:value.edition,revision:value.revision,sha256:value.sha256});
}
const sameList=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>x===b[i]);
const count=(items,adult)=>Array.isArray(items)?items.filter(value=>value===adult).length:-1;
const commonNeon=(after,before)=>after?.stage==='egg'&&after.currentTama!==before.currentTama;
const contracts=Object.freeze({
  // Use the native Field release branch for Food to keep its stock evidence
  // distinct from Lab Invite; the optional Food-to-Garden case is not covered.
  food:{
    ready:(lab,neon)=>lab?.screen==='send-food-ready'&&label(lab.simulationForm)&&
      neon?.screen==='get-food-ready'&&neon.stage==='adult'&&label(neon.currentTama)&&!neon.specialFoodForm,
    complete:(lab,neon,base)=>lab?.simulationForm===base.mylab.simulationForm&&commonNeon(neon,base.neon)&&
      neon.specialFoodForm===base.mylab.simulationForm&&label(neon.specialFoodName)&&label(neon.receiptPlanet)&&
      neon.releasedTo==='field'&&neon.releasedAdult===base.neon.currentTama,
    cold:(lab,neon,base,received)=>lab?.simulationForm===base.mylab.simulationForm&&
      ['egg','baby','kid','young'].includes(neon?.stage)&&neon.currentTama!==base.neon.currentTama&&
      neon.specialFoodName===received.neon.specialFoodName&&neon.specialFoodForm===received.neon.specialFoodForm&&
      neon.receiptPlanet===received.neon.receiptPlanet,
    rollback:(lab,neon,base)=>lab?.simulationForm===base.mylab.simulationForm&&
      neon?.stage==='adult'&&neon.currentTama===base.neon.currentTama&&!neon.specialFoodForm
  },
  invite:{
    ready:(lab,neon)=>lab?.screen==='lab-invite-ready'&&neon?.screen==='release-into-lab-ready'&&
      neon.stage==='adult'&&label(neon.currentTama)&&Array.isArray(lab.garden)&&lab.garden.length<6&&
      count(lab.garden,neon.currentTama)===0,
    complete:(lab,neon,base)=>commonNeon(neon,base.neon)&&count(lab?.garden,base.neon.currentTama)===1&&
      sameList(lab.garden.filter(id=>id!==base.neon.currentTama),base.mylab.garden),
    rollback:(lab,neon,base)=>sameList(lab?.garden,base.mylab.garden)&&
      neon?.stage==='adult'&&neon.currentTama===base.neon.currentTama
  }
});

async function exercise(contract,action,{mylab,neon,fixtures,signal,identify,observe,nativeTransfer,
  checkpoint,reopen,rollback,dispose}={}){
  const source={mylab,neon}, allocated=new Set([mylab,neon].filter(Boolean));let cable;
  const guard=()=>{if(signal?.aborted)throw Error('Neon transfer canceled; discard all disposable guests.');};
  const doCall=async(fn,...args)=>{guard();const value=await fn(...args);guard();return value;};
  const readObservation=async(...args)=>structuredClone(await doCall(observe,...args));
  async function allocate(make,...args){
    guard();const value=await make(...args),guest=make===rollback?value?.guest:value;
    if(!guest||allocated.has(guest))throw Error('Native restore must open a distinct disposable guest.');
    allocated.add(guest);guard();return value;
  }
  try{
    if(!mylab||!neon||mylab===neon||
       ![identify,observe,nativeTransfer,checkpoint,reopen,rollback,dispose].every(x=>typeof x==='function'))
      throw Error('Two independent native guests and capture/reload/rollback callbacks are required.');
    const scope={mylab:opened(fixtures?.mylab,'mylab'),neon:opened(fixtures?.neon,'neon')};
    async function id(guest,role){
      const actual=await doCall(identify,guest,role),wanted=scope[role];
      if(actual?.role!==role||actual.edition!==wanted.edition||actual.revision!==wanted.revision||actual.sha256!==wanted.sha256)
        throw Error('Wrong native guest role, measured firmware identity or edition.');
    }
    const before={},baseline={},originalHash={},after={},loaded={},reloaded={},restored={};
    for(const role of roles){
      await id(source[role],role);
      before[role]=await readObservation(source[role],role,'before');
    }
    if(!contract.ready(before.mylab,before.neon))throw Error('Native starting state is not ready for this exact action.');
    for(const role of roles){
      baseline[role]=await doCall(checkpoint,source[role],role,'baseline');
      if(!isHash(baseline[role]?.sha256))throw Error('Missing exact baseline native checkpoint.');
      originalHash[role]=baseline[role].sha256;
    }
    cable=openParadiseGiftCable(mylab,neon,{requireNativeQuiet:true});
    await doCall(nativeTransfer,{mylab,neon,step:n=>{guard();return cable.step(n);}});
    const wire=cable.report();
    if(!wire.labBytes||!wire.paradiseBytes)throw Error('Native UART exchange was not bidirectional.');
    const quiet=cable.sealQuiet();cable.close();
    for(const role of roles)after[role]=await readObservation(source[role],role,'completed');
    if(!contract.complete(after.mylab,after.neon,before))throw Error('Native post-transfer state did not match this action.');
    for(const role of roles){
      loaded[role]=await allocate(reopen,source[role],role);
      await id(loaded[role],role);
      reloaded[role]=await readObservation(loaded[role],role,'cold-reload');
    }
    if(!(contract.cold??contract.complete)(reloaded.mylab,reloaded.neon,before,after))throw Error('The expected state did not persist after cold reload.');
    for(const role of roles){
      const displaced=await doCall(checkpoint,loaded[role],role,'displaced'),displacedHash=displaced?.sha256;
      if(!isHash(displacedHash)||role==='neon'&&displacedHash===originalHash[role]||
         action==='lab-invite'&&displacedHash===originalHash[role])throw Error('Missing displaced checkpoint evidence.');
      const checked=await allocate(rollback,{role,baseline:baseline[role],displaced,loaded:loaded[role]});
      if(checked.appliedSha256!==originalHash[role]||checked.retainedDisplacedSha256!==displacedHash)
        throw Error('Rollback must restore exact original and preserve displaced checkpoint.');
      await id(checked.guest,role);
      restored[role]=await readObservation(checked.guest,role,'rolled-back');
    }
    if(!contract.rollback(restored.mylab,restored.neon,before))throw Error('Native rollback observations do not match baseline.');
    return Object.freeze({action,edition:'neon-planets',wire,quiet,guestVerified:false,unlocks:false,
      status:'REQUIRES INDEPENDENT RETAIL REVIEW'});
  }finally{
    try{cable?.close();}finally{if(typeof dispose==='function')await dispose([...allocated]);}
  }
}

export const exerciseNeonFood=options=>exercise(contracts.food,'send-food',options);
export const exerciseNeonLabInvite=options=>exercise(contracts.invite,'lab-invite',options);
