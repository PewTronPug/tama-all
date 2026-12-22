/* Original Friends MMIO discovery comparison. Never a radio decoder,
 * physical capture validator, or retail transfer gate. No guest writes. */
import {nativeByteLength} from './native-byte-length.mjs';
const MAX_BYTES=512*1024,MAX_CYCLES=120000000,MAX_EVENTS=4096;
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const keys=(obj,names)=>obj!==null&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).sort().join(',')===names.split(',').sort().join(',');
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
const phases=['Idle / no peer','Native Bump ready menu','Native Bump ready menu'];
const stamps=['SYNTHETIC TEST ONLY','STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED'];
const receiptKeys='format,captureId,stamp,model,revision,firmwareSha256,cycles,dropped,count,truncated,records,actualScheduler,radioFrames,nativeMenuObserved,guestVerified,unlocks,operatorPhase,phaseIndependentlyVerified';
function validate(row,phase){
 if(!keys(row,receiptKeys)||row.format!=='friends-cap-address-v2'||typeof row.captureId!=='string'||! /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(row.captureId)||row.model!=='friends'||!stamps.includes(row.stamp)||typeof row.revision!=='string'||!row.revision.trim()||row.revision.length>120||!hash(row.firmwareSha256)||typeof row.cycles!=='string'||!/^[1-9][0-9]{0,8}$/.test(row.cycles)||!int(Number(row.cycles),1,MAX_CYCLES)||
   row.operatorPhase!==phase||row.phaseIndependentlyVerified!==false||row.actualScheduler!==true||row.radioFrames!==false||row.nativeMenuObserved!==false||row.guestVerified!==false||row.unlocks!==false||row.truncated!==false||row.dropped!==0||
   !Array.isArray(row.records)||!int(row.count,0,MAX_EVENTS)||row.records.length!==row.count)throw Error('Incomplete, unreviewed or incompatible Friends observation window.');
 let prior=-1;for(const r of row.records){
  const address=typeof r?.address==='string'&&/^0x[0-9a-f]{4}$/.test(r.address)?Number(r.address):-1,reg=address&255;
  if(!keys(r,'instructionCycle,address,direction')||!int(r.instructionCycle,0,Number(row.cycles))||r.instructionCycle<prior||address>>12!==3||!((reg>=0x11&&reg<=0x16)||(reg>=0x70&&reg<=0x7f))||!['read','write'].includes(r.direction))throw Error('Invalid or non-Friends native trace metadata.');
  prior=r.instructionCycle;
 }
 return row;
}
const eventKey=r=>r.address+':'+r.direction;
const histogram=rows=>{const h=new Map();for(const r of rows)h.set(eventKey(r),(h.get(eventKey(r))??0)+1);return h;};
function sample(rows,cycles){return rows.filter(r=>r.instructionCycle<cycles);}
export async function compareFriendsTraceFiles({files,review,authorized}={}){
 // Capture mutable caller input synchronously: no file or review may change across digest awaits.
 if(authorized!==true||!Array.isArray(files)||files.length!==3||review?.model!=='friends'||!hash(review.firmwareSha256)||typeof review.revision!=='string'||!review.revision.trim()||review.revision.length>120||!Array.isArray(review.fileSha256)||review.fileSha256.length!==3||review.fileSha256.some(x=>!hash(x)))throw Error('Exact original Friends firmware and three reviewed file hashes required.');
 const ownedReview={model:review.model,firmwareSha256:review.firmwareSha256,revision:review.revision,fileSha256:[...review.fileSha256]};
 const owned=files.map(x=>{const n=nativeByteLength(x);if(!int(n,1,MAX_BYTES))throw Error('Bound local Friends trace JSON required.');return new Uint8Array(x);});
 try{
  const fileSha256=await Promise.all(owned.map(sha));
  if(fileSha256.some((x,i)=>x!==ownedReview.fileSha256[i]))throw Error('Trace file SHA-256 mismatch.');
  // Exact duplicate Bump receipts cannot demonstrate two independently attempted recordings.
  if(fileSha256[1]===fileSha256[2])throw Error('Two distinct Bump observation files required; identical receipt is not independent evidence.');
  const rows=owned.map((bytes,i)=>{let row;try{row=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{throw Error('Invalid trace JSON.');}return validate(row,phases[i]);});
  if(new Set(rows.map(x=>x.captureId)).size!==3)throw Error('Distinct native capture IDs required.');
  if(rows.some(x=>x.firmwareSha256!==ownedReview.firmwareSha256||x.revision!==ownedReview.revision||x.stamp!==rows[0].stamp))throw Error('Mixed firmware/revision or synthetic/stock trace modes refused.');
  const durations=rows.map(x=>Number(x.cycles)),windowCycles=Math.min(...durations),sampled=rows.map(x=>sample(x.records,windowCycles)),hist=sampled.map(histogram);
  const union=[...new Set(hist.flatMap(x=>[...x.keys()]))].sort();
  const events=union.map(key=>Object.freeze({event:key,idle:hist[0].get(key)??0,bump1:hist[1].get(key)??0,bump2:hist[2].get(key)??0}));
  const a=sampled[1],b=sampled[2],length=Math.min(a.length,b.length);let samePrefix=0,firstDifference=null;
  while(samePrefix<length&&eventKey(a[samePrefix])===eventKey(b[samePrefix]))samePrefix++;
  if(samePrefix<length||a.length!==b.length)firstDifference=samePrefix;
  let maxAbsoluteCycleDelta=null,minAbsoluteCycleDelta=null;
  for(let i=0;i<samePrefix;i++){const delta=Math.abs(a[i].instructionCycle-b[i].instructionCycle);maxAbsoluteCycleDelta=maxAbsoluteCycleDelta===null?delta:Math.max(maxAbsoluteCycleDelta,delta);minAbsoluteCycleDelta=minAbsoluteCycleDelta===null?delta:Math.min(minAbsoluteCycleDelta,delta);}
  return Object.freeze({stamp:rows[0].stamp,model:'friends',revision:ownedReview.revision,firmwareSha256:ownedReview.firmwareSha256,fileSha256:Object.freeze(fileSha256),windowCycles,durations:Object.freeze(durations),equalDuration:durations.every(x=>x===windowCycles),
    eventCounts:Object.freeze(sampled.map(x=>x.length)),events:Object.freeze(events),matchingBumpPrefixEvents:samePrefix,firstDifferenceIndex:firstDifference,
    bumpSequenceEqual:a.length===b.length&&samePrefix===a.length,bumpTimingExact:a.length>0&&a.length===b.length&&samePrefix===a.length&&maxAbsoluteCycleDelta===0,
    minAbsoluteCycleDelta,maxAbsoluteCycleDelta,comparisonOnly:true,independentCaptureProven:false,physicalCaptureVerified:false,nativeMenuObserved:false,radioFrames:false,guestVerified:false,unlocks:false});
 }finally{for(const bytes of owned)bytes.fill(0);}
}
