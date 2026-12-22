import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createT7BrowserCore} from '../t7-local/t7-browser-core.mjs';
import {exerciseFriendsBumpGift,reviewFriendsBumpTrace} from './friends-bump-lab.mjs';
const t7Wasm=new Uint8Array(readFileSync(new URL('../t7-local/t7-local.wasm',import.meta.url)));
const sha=x=>createHash('sha256').update(x).digest('hex');
const digest=n=>n.repeat(64);
const spans=[{role:'sender',start:0,stop:9,segmentSha256:digest('1'),bytes:2},{role:'recipient',start:9,stop:12,segmentSha256:digest('2'),bytes:2}];
function example(windows=spans){
 const traceFile=new TextEncoder().encode(JSON.stringify({schema:'friends-bump-lab-timeline-v1',clock:'measured-microseconds',spans:windows}));
 return {traceFile,review:{schema:'friends-bump-physical-review-v1',route:'original-friends-native-bump',action:'jewelry-gift',
  captureReference:'generated timing only',traceSha256:sha(traceFile)}};
}
test('opaque timestamped capture checks do not decode or verify RF framing',async()=>{
 const good=await reviewFriendsBumpTrace(example());assert(!good.framingVerified&&!good.unlocks);
 await assert.rejects(reviewFriendsBumpTrace(example([{...spans[0]}, {...spans[1],start:8}])),/window/);
 await assert.rejects(reviewFriendsBumpTrace(example([spans[0],{...spans[1],role:'sender'}])),/Both/);
});
test('actual native Friends T7P1 fresh reload/rollback with generated identities; no real Bump credit',async()=>{
 const module=await WebAssembly.compile(t7Wasm);
 for(const mode of ['ok','cross','route','cancel']){
  const ctl=new AbortController(),{review,traceFile}=example(),fixtures={},before={},after={};let disposed=[],activated=false;
  for(const [i,role] of ['sender','recipient'].entries()){
   const firmware=new Uint8Array(786432);
   new DataView(firmware.buffer).setUint16(0x7ffc,0x4000,true);firmware[80000]=i;
   fixtures[role]={model:'friends',variant:'original-friends',format:'T7P1',firmwareSha256:sha(firmware),revision:'generated',firmware};
   const g=await createT7BrowserCore({id:12,bytes:firmware,wasm:module});
   try{before[role]=await g.save();g.tick(100);after[role]=await g.save();}finally{g.free();}
  }
  Object.assign(review,{senderFirmwareSha256:fixtures.sender.firmwareSha256,recipientFirmwareSha256:fixtures.recipient.firmwareSha256,
    senderRevision:'generated',recipientRevision:'generated',jewelry:'generated',senderBefore:1,senderAfter:0});
  const sender={},recipient={};
  if(mode==='cross')fixtures.recipient.variant='dream-town';
  const job=exerciseFriendsBumpGift({sender,recipient,fixtures,review,traceFile,t7Wasm,signal:ctl.signal,
   identify:(_,role)=>({...fixtures[role],role}),
   observe:(_,role,phase)=>({menu:'jewelry-box',jewelry:'generated',nativeGiftReceipt:true,
    count:['before','rolled-back'].includes(phase)?(role==='sender'?1:0):(role==='sender'?0:1)}),
   checkpoint:(_,role,phase)=>({format:'T7P1',firmwareSha256:fixtures[role].firmwareSha256,bytes:phase==='displaced'?after[role]:before[role]}),
   exchange:()=>{activated=true;return {route:mode==='route'?'tamago-ir':'native-friends-bump',traceSha256:review.traceSha256,quietAfter:true};},
   reopen:()=>({}),rollback:({baseline,displaced})=>{if(mode==='cancel')ctl.abort();
    return {guest:{restored:true},appliedSha256:baseline.sha256,retainedDisplacedSha256:displaced.sha256};},
   dispose:gs=>{disposed=gs;}});
  if(mode==='ok'){const result=await job;assert(!result.guestVerified&&!result.unlocks);assert.equal(disposed.length,6);}
  else{await assert.rejects(job);assert(disposed.includes(sender)&&disposed.includes(recipient));if(mode==='cross')assert(!activated);if(mode==='cancel')assert(disposed.some(x=>x.restored));}
 }
});
