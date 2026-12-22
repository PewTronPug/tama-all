import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {exercisePsPierceSlot} from './ps-pierce-slot-lab.mjs';
const sha=x=>x.repeat(64);
test('generated exact removable pack: empty/confirmed occupied, dependency/revision, fresh rollback and cancellation',async()=>{
 for(const mode of ['empty','replace','dependent','declined','conflict','jpeg','wrong-route','reload','cold-bus','undo-bus','undo','late-cancel']){
  const media=Uint8Array.of(...(mode==='jpeg'?[255,216,255,217]:[1,2,3,4]));
  const fixture={schema:'ps-deco-pierce-love-melody-v1',action:'pierce-slot',model:'ps',profile:'ps-ccp1',
    pack:'bandai-love-melody-4543112781857000',revision:'generated',firmwareSha256:sha('1'),
    mediaSha256:createHash('sha256').update(media).digest('hex')};
  const receipt={...fixture,schema:'ps-pierce-slot-capture-v1',captureSha256:sha('3'),measuredBus:'generated diagnostic fixture'};
  const receiver={},loaded={},restored={},signal=new AbortController();
  const occupied=['replace','declined'].includes(mode);
  const original={action:'pierce-slot',busObserved:true,slot:occupied?'occupied':'empty',slotRevision:'start',
    activePetDependsOnMedia:mode==='dependent',insertedMediaSha256:occupied?sha('8'):undefined};
  let probes=0,inserted=false,disposed=[];
  const run=exercisePsPierceSlot({fixture,media,capture:receipt,receiver,signal:signal.signal,
    identify:()=>fixture,slotProbe:guest=>(guest===receiver&&inserted||guest===loaded)?{...original,busObserved:mode!=='cold-bus'||guest!==loaded,slot:'occupied',slotRevision:'inserted',insertedMediaSha256:fixture.mediaSha256}:
      mode==='undo-bus'&&guest===restored?{...original,busObserved:false}:mode==='conflict'&&++probes>1?{...original,slotRevision:'changed'}:original,
    confirmReplacement:()=>mode!=='declined',
    insert:({expectedSlotRevision})=>{inserted=true;return {route:mode==='wrong-route'?'ir-jpeg':'native-ps-pierce-slot',
      captureSha256:receipt.captureSha256,mediaSha256:fixture.mediaSha256,revisionChecked:expectedSlotRevision};},
    observe:(_,phase)=>{const show=phase==='activated'||phase==='cold-reload'&&mode!=='reload';
      return {detectedPack:show?fixture.pack:null,cafeDestinationPresent:show};},
    checkpoint:(_,phase)=>({sha256:sha(phase==='baseline'?'4':'5')}),
    reopen:()=>loaded,
    rollback:()=>{if(mode==='late-cancel')signal.abort();return {guest:restored,
      appliedSha256:sha('4'),retainedDisplacedSha256:sha(mode==='undo'?'7':'5')};},
    dispose:guests=>{disposed=guests;}});
  if(['empty','replace'].includes(mode)){
    const result=await run;assert(!result.guestVerified&&!result.unlocks);assert.equal(disposed.length,3);
  }else{
    await assert.rejects(run);assert(disposed.includes(receiver));
    if(['dependent','declined','conflict','jpeg'].includes(mode))assert.equal(inserted,false);
    if(mode==='late-cancel')assert(disposed.includes(restored));
  }
 }
});
