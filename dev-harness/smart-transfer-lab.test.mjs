import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {exerciseTamaSmaCard,exerciseSmartStation} from './smart-transfer-lab.mjs';
const firmware=new Uint8Array(0x1000000),cardWasm=new Uint8Array(readFileSync(new URL('./smart-card-generated-fixture.wasm',import.meta.url)));
const hash=b=>createHash('sha256').update(b).digest('hex');
const firmwareSha256=hash(firmware);
for(const [path,run] of [['tamasma-card',exerciseTamaSmaCard],['smart-station',exerciseSmartStation]]){
 test('separate generated '+path+' contract, cold state/rollback and no self-certification',async()=>{
  const card=path==='tamasma-card',modes=['ok','cross','cold','cancel',...(card?['dependency','decline','replace','stale']:[])];
  for(const mode of modes){
   const artifact=card?new Uint8Array(0x20000):Uint8Array.of(1,2,3,4);
   const artifactSha256=hash(artifact);
   const fixture={schema:'smart-native-transfer-v1',path,media:card?'removable-card':'station',model:'smart',edition:'generated',revision:'generated',
    firmwareSha256,artifactSha256,nativeMenu:'generated',nativeItem:'generated item',pack:'sweets-friends-bandai-01-2567',stationSource:'generated named sender'};
   const receiver={},cold={},restored={},ctl=new AbortController();
   const capture={...fixture,schema:card?'smart-removable-card-capture-v1':'smart-station-native-capture-v1',
    path:mode==='cross'?(card?'smart-station':'tamasma-card'):path,observedTransport:'synthetic only',captureSha256:artifactSha256};
   const base=Uint8Array.of(3,0),post=Uint8Array.of(5,0);
   const occupied=['decline','replace'].includes(mode);
   let disposed=[],probes=0,writes=0;
   const result=run({fixture,capture,firmware,artifact,cardWasm:card?cardWasm:undefined,receiver,signal:ctl.signal,
    identify:()=>fixture,probeSlot:g=>({nativeSlotObserved:true,bus:'removable-card',state:occupied?'occupied':'empty',
     detectedMediaSha256:g===receiver&&writes?artifactSha256:undefined,detectedPack:g===receiver&&writes?fixture.pack:undefined,
     revision:g===receiver&&writes?'inserted':mode==='stale'&&++probes>1?'changed':'before',occupiedSha256:occupied?hash(base):undefined,activePetDependsOnMedia:mode==='dependency'}),
    confirmReplacement:()=>mode!=='decline',
    observe:(_,phase)=>({menu:fixture.nativeMenu,item:fixture.nativeItem,activePack:fixture.pack,
      count:phase==='before'||phase==='rolled-back'||mode==='cold'&&phase==='cold-reload'?0:1}),
    checkpoint:(_,phase)=>({bytes:phase==='displaced'?post:base,firmwareSha256,fixedFormat:'smart-native-checkpoint'}),
    receive:()=>{writes++;return {path,route:card?'native-smart-card-slot':'native-smart-station',
      captureSha256:artifactSha256,artifactSha256,slotRevision:'before',detectedPack:fixture.pack};},
    reopen:()=>cold,rollback:()=>{if(mode==='cancel')ctl.abort();return {guest:restored,appliedSha256:hash(base),retainedDisplacedSha256:hash(post)};},
    dispose:g=>{disposed=g;}});
   if(['ok','replace'].includes(mode)){const r=await result;assert(!r.guestVerified&&!r.unlocks);assert.equal(disposed.length,3);}
   else{await assert.rejects(result);assert(disposed.includes(receiver));if(mode==='cancel')assert(disposed.includes(restored));}
   if(['cross','dependency','decline','stale'].includes(mode))assert.equal(writes,0);
  }
 });
}
