import {test} from 'node:test';import assert from 'node:assert/strict';
import {generateLocalProof,validateLocalProof,verifiedPublic,createPinnedSession} from './peer-proof.mjs';
const id1='11111111-1111-4111-8111-111111111111',id2='22222222-2222-4222-8222-222222222222',room='33333333-3333-4333-8333-333333333333';
async function pair(a,b){const q1=[],q2=[],left=createPinnedSession({room,ownId:id1,peerId:id2,role:'offer',transport:'secure-relay',local:a,peerProof:b.proof,peerPublic:await verifiedPublic(b.proof),send:x=>q1.push(x)}),right=createPinnedSession({room,ownId:id2,peerId:id1,role:'answer',transport:'secure-relay',local:b,peerProof:a.proof,peerPublic:await verifiedPublic(a.proof),send:x=>q2.push(x)});await left.start();await right.start();await right.handshake(q1.shift());await left.handshake(q2.shift());await right.handshake(q1.shift());await left.handshake(q2.shift());assert(left.ready()&&right.ready());return {left,right};}
test('pinned nonextractable key, bidirectional fresh proof and signed full frame',async()=>{
 const a=await generateLocalProof(),b=await generateLocalProof();await validateLocalProof(a);await assert.rejects(crypto.subtle.exportKey('pkcs8',a.privateKey));assert.equal(Object.keys(a.proof).sort().join(','),'algorithm,fingerprint,publicKey');
 const {left,right}=await pair(a,b),signed=await left.wrap('exact bytes');
 assert.equal(await right.unwrap(signed),'exact bytes');await assert.rejects(right.unwrap(signed.replace('exact bytes','tampered')));await assert.rejects(right.unwrap('exact bytes'));await assert.rejects(left.unwrap(signed));
 const fresh=await pair(a,b);await assert.rejects(fresh.right.unwrap(signed));await assert.rejects(verifiedPublic({...a.proof,fingerprint:b.proof.fingerprint}));
});
test('wrong, reflected, or unsigned pre-proof frames cannot enter a pinned session',async()=>{
 const a=await generateLocalProof(),b=await generateLocalProof(),other=await generateLocalProof();const q=[];
 const left=createPinnedSession({room,ownId:id1,peerId:id2,role:'offer',transport:'relay',local:a,peerProof:b.proof,peerPublic:await verifiedPublic(b.proof),send:x=>q.push(x)});
 await left.start();const nonce=JSON.parse(q[0]);await assert.rejects(left.handshake(q[0]),/Wrong pinned peer/);
 const wrong=[1,'tama-pin-nonce',room,id2,id1,'answer',other.proof.fingerprint,a.proof.fingerprint,nonce[8]];
 await assert.rejects(left.handshake(JSON.stringify(wrong)),/Wrong pinned peer/);await assert.rejects(left.handshake('["hello"]'),/handshake refused/);await assert.rejects(left.wrap('not ready'),/incomplete/);
 assert.equal(left.ready(),false);
});
