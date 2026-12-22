import {test} from 'node:test';import assert from 'node:assert/strict';import {vapidPublicKey,subscribeReviewed,privateSubscriptionExport,wakeExportAllowed} from './push-setup.mjs';
const b64=b=>Buffer.from(b).toString('base64url'),raw=Uint8Array.from([4,...new Uint8Array(64).fill(5)]),key=b64(raw),owner='11111111-1111-4111-8111-111111111111';
const sub={options:{applicationServerKey:raw.buffer},toJSON:()=>({endpoint:'https://updates.push.services.mozilla.com/push/v1/generated',keys:{auth:b64(new Uint8Array(16)),p256dh:key},extra:'never exported'})};
const capability=()=>({available:true,permission:'granted',ios:false,installed:false}),consent=()=>true;
test('reviewed subscribe called synchronously, exact key and no existing replacement',async()=>{
 let calls=0;const registration={pushManager:{subscribe:opts=>{calls++;assert(opts.userVisibleOnly);assert.deepEqual(opts.applicationServerKey,raw);return Promise.resolve(sub);}}};
 const args={registration,key,owns:()=>true,capability,consent};
 const pending=subscribeReviewed(args);assert.equal(calls,1);assert.equal(await pending,sub);
 assert.equal(await subscribeReviewed({...args,existing:sub}),sub);assert.equal(calls,1);
 await assert.rejects(subscribeReviewed({...args,existing:{options:{applicationServerKey:new Uint8Array(65).buffer}}}),/different/);assert.equal(calls,1);
 await assert.rejects(subscribeReviewed({...args,capability:()=>({...capability(),ios:true,installed:false})}),/required/);
});
test('withdrawal during pending subscription never exports details or replaces existing',async()=>{
 let allowed=true,release;const p=subscribeReviewed({registration:{pushManager:{subscribe:()=>new Promise(r=>release=r)}},key,owns:()=>allowed,capability,consent});
 allowed=false;release(sub);await assert.rejects(p,/changed/);
 assert.deepEqual(Object.keys(privateSubscriptionExport(sub,owner,key)).sort(),['kind','ownerId','serverKey','subscription','v']);
 assert(!JSON.stringify(privateSubscriptionExport(sub,owner,key)).includes('never exported'));
 assert.throws(()=>privateSubscriptionExport({...sub,toJSON:()=>({endpoint:'http://localhost/',keys:{auth:'a',p256dh:'b'}})},owner,key));
 assert.throws(()=>vapidPublicKey('invalid'));
});

test('friend revoked during held local fingerprint read cannot emit signed wake export',async()=>{const friend='22222222-2222-4222-8222-222222222222',held={wake:{from:owner,to:friend,expires:Date.now()+60000},revision:3,ownerFingerprint:'own',friendFingerprint:'peer'};let state={profile:{id:owner},revision:3,blocked:{},friends:{[friend]:{playdates:true,proof:{fingerprint:'peer'}}}},release,started;const waiting=new Promise(r=>started=r);const p=wakeExportAllowed({held,owns:()=>true,readState:async()=>state,readFingerprint:()=>{started();return new Promise(r=>release=r);}});await waiting;state={...state,revision:4,blocked:{[friend]:true}};release('own');assert.equal(await p,false);});
