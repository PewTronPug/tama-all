import {test} from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
import {openFriendsBrowserTrace} from './friends-browser-trace.mjs';import {compareFriendsTraceFiles} from './friends-trace-compare.mjs';
const binary=await readFile(new URL('./friends-browser-trace.wasm',import.meta.url)),firmware=new Uint8Array(786432);
firmware.fill(0xea,0x4000);firmware.set([0xad,0x16,0x30,0xad,0x70,0x30,0x4c,0,0xc0],0x4000);firmware[0x4020]=0x40;
for(let i=0x7fc0;i<0x7fe0;i+=2){firmware[i]=0x20;firmware[i+1]=0xc0;}firmware[0x7ffc]=0;firmware[0x7ffd]=0xc0;
const sha=b=>createHash('sha256').update(b).digest('hex'),review={model:'friends',revision:'GENERATED',firmwareSha256:sha(firmware)};
const labels=['Idle / no peer','Native Bump ready menu','Native Bump ready menu'];
async function traces(){const out=[];for(const label of labels){const c=await openFriendsBrowserTrace({binary,firmware,review,authorized:true,fixtureMode:'synthetic'});try{assert(c.start());c.tick(100);out.push({...c.finish(),operatorPhase:label,phaseIndependentlyVerified:false});}finally{c.free();}}return out;}
const encode=rows=>rows.map(x=>new TextEncoder().encode(JSON.stringify(x)));
const args=files=>({files,review:{...review,fileSha256:files.map(sha)},authorized:true});
test('actual generated native capture windows compare exact address sequence without inventing Bump behavior',async()=>{
 const rows=await traces(),files=encode(rows),r=await compareFriendsTraceFiles(args(files));
 assert.equal(r.stamp,'SYNTHETIC TEST ONLY');assert(r.eventCounts.every(x=>x>0));assert.equal(r.events.length,2);
 assert.equal(r.bumpTimingExact,true);assert.equal(r.bumpSequenceEqual,true);assert.equal(r.firstDifferenceIndex,null);
 assert.equal(r.guestVerified,false);assert.equal(r.physicalCaptureVerified,false);assert.equal(r.independentCaptureProven,false);assert.equal(r.unlocks,false);
});
test('refuses wrong model, hash, phase, duplicate IDs, mixed stock, dropped data, invented fields and values',async()=>{
 const rows=await traces(),files=encode(rows);
 const cases=[{model:'tamago'},{operatorPhase:labels[0]},{stamp:'STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED'},{truncated:true,dropped:1},{captureId:rows[1].captureId},{nativeMenuObserved:true},{records:[{...rows[2].records[0],value:7}],count:1},{records:[{...rows[2].records[0],address:'0x4011'}],count:1}];
 for(const change of cases){const bad=encode([rows[0],rows[1],{...rows[2],...change}]);await assert.rejects(compareFriendsTraceFiles(args(bad)));}
 await assert.rejects(compareFriendsTraceFiles({...args(files),review:{...args(files).review,fileSha256:['0'.repeat(64),sha(files[1]),sha(files[2])]}}),/SHA-256/);
 await assert.rejects(compareFriendsTraceFiles(args([files[0],files[1],files[1]])),/distinct/);
});
test('compare unequal windows uses shared prefix and snapshots file/review before digest',async()=>{
 const rows=await traces();rows[2]={...rows[2],cycles:String(Number(rows[2].cycles)+1)};const files=encode(rows),request=args(files);
 const result=compareFriendsTraceFiles(request);files[2].fill(0);request.review.fileSha256[2]='0'.repeat(64);request.review.revision='mutated';const r=await result;
 assert.equal(r.equalDuration,false);assert.equal(r.windowCycles,Number(rows[0].cycles));assert.equal(r.bumpSequenceEqual,true);assert.equal(r.unlocks,false);
});

test('strict-prefix comparison identifies first absent event without implying Bump verification',async()=>{const rows=await traces();rows[2]={...rows[2],records:rows[2].records.slice(0,1),count:1};const r=await compareFriendsTraceFiles(args(encode(rows)));assert.equal(r.bumpSequenceEqual,false);assert.equal(r.firstDifferenceIndex,1);assert.equal(r.unlocks,false);});
