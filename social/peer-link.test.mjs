import {test} from 'node:test';import assert from 'node:assert/strict';import {pack,unpack,parseSignal,relayEndpoint,profileProjection} from './peer-link.mjs';
const id1='11111111-1111-4111-8111-111111111111',id2='22222222-2222-4222-8222-222222222222',room='33333333-3333-4333-8333-333333333333',request='44444444-4444-4444-8444-444444444444';
const waitEvent=async predicate=>{for(let i=0;i<500&&!predicate();i++)await new Promise(r=>setTimeout(r,10));assert.ok(predicate(),'Timed out waiting for peer event');};
const f={kind:'invite',room,request,from:id1,to:id2,seq:2,edition:'Land',parent:null,action:'playdate',itemId:null,nextId:null,nextEdition:null,profileCard:null};
test('strict typed invite packet checksum, version, target and size',async()=>{
 const p=await pack(f);assert.deepEqual(await unpack(p),f);
 const a=JSON.parse(p);a[0]=a[0].replace('Land','Sky');await assert.rejects(unpack(JSON.stringify(a)),/checksum/i);
 await assert.rejects(pack({...f,edition:'Unknown'}));await assert.rejects(pack({...f,to:id1}));await assert.rejects(pack({...f,parent:request}));await assert.rejects(unpack('x'.repeat(4097)));
});
test('manual signal strict room and expected type',()=>{
 const s=JSON.stringify({v:1,room,desc:{type:'offer',sdp:'v=0\r\ngenerated test SDP here'}});assert.equal(parseSignal(s,'offer').room,room);assert.throws(()=>parseSignal(s,'answer'));assert.throws(()=>parseSignal(s,'offer',id1));assert.throws(()=>parseSignal(s.replace('"v":1','"v":2'),'offer'));
});
import {createInvitePeer} from './peer-link.mjs';
test('cancel during asynchronous permission check does not open any socket',async()=>{
 let resolve,opened=0;const before=globalThis.WebSocket;globalThis.WebSocket=class{constructor(){opened++;}};
 try{
  const p=createInvitePeer({ownId:id1,friendId:id2,allow:()=>new Promise(r=>resolve=r)});
  const task=p.relay();p.close('Canceled');resolve(true);await assert.rejects(task,/canceled/i);assert.equal(opened,0);
 }finally{if(before===undefined)delete globalThis.WebSocket;else globalThis.WebSocket=before;}
});

for(const mode of ['invite','counter'])test('terminal '+mode+' request cannot be replayed with fresh sequence',async()=>{
 const prev=globalThis.WebSocket;let ws;const tick=()=>new Promise(r=>setTimeout(r,10));const until=async predicate=>{for(let i=0;i<300&&!predicate();i++)await tick();assert.ok(predicate(),'Timed out waiting for peer event');};
 globalThis.WebSocket=class{constructor(){ws=this;this.readyState=1;}close(){this.readyState=3;}send(){}};
 const own=id1,other=id2,req=crypto.randomUUID(),received=[],states=[],receipts=[];
 const p=createInvitePeer({ownId:own,friendId:other,onInvite:x=>received.push(x),onStatus:x=>states.push(x),onReceipt:x=>receipts.push(x)});
 try{const room=await p.relay(),f=(kind,seq,request=null,edition=null,parent=null)=>pack({kind,room,request,from:other,to:own,seq,edition,parent,action:kind==='hello'?null:'playdate',itemId:null,nextId:null,nextEdition:null,profileCard:null});
  ws.onmessage({data:'TAMA-RELAY-READY-V1'});ws.onmessage({data:await f('hello',1)});await until(()=>states.at(-1)?.reachable);
  if(mode==='invite'){ws.onmessage({data:await f('invite',2,req,'Land')});}
  else{await p.invite('Land');ws.onmessage({data:await f('counter',2,req,'Water',received.at(-1).request)});}
  await until(()=>received.some(x=>x.direction==='incoming'&&x.request===req));await p.respond('accept',mode==='invite'?'Land':'Water',req);ws.onmessage({data:await f('result-accepted',3,req,mode==='invite'?'Land':'Water',req)});await until(()=>receipts.some(x=>x.request===req&&x.status==='accepted'));
  if(mode==='invite'){ws.onmessage({data:await f('invite',4,req,'Land')});}
  else{await p.invite('Land');ws.onmessage({data:await f('counter',4,req,'Water',received.at(-1).request)});}
  await until(()=>states.at(-1)?.reachable===false);assert.equal(received.filter(x=>x.direction==='incoming').length,1);assert.equal(states.at(-1).reachable,false);assert.match(states.at(-1).state,/request|identifiers/i);
 }finally{p.close();if(prev===undefined)delete globalThis.WebSocket;else globalThis.WebSocket=prev;}
});

test('optional secure relay uses only current HTTPS app origin and fixed path',()=>{
 assert.equal(relayEndpoint('local',null,null),'ws://127.0.0.1:8770/social/');
 assert.equal(relayEndpoint('secure','https://example.test/tama-all/','https://example.test'),'wss://example.test/tama-all/social-relay/');
 for(const base of ['http://example.test/','https://evil.test/','https://a:b@example.test/','https://example.test/?q=1','https://example.test/#room','https://example.test/not-directory'])assert.throws(()=>relayEndpoint('secure',base,'https://example.test'));
 assert.throws(()=>relayEndpoint('unknown','https://example.test/','https://example.test'));
});

test('response targets exact reviewed request, never a replacement with the same planet',async()=>{
 const prior=globalThis.WebSocket;let ws;const notices=[],states=[];
 globalThis.WebSocket=class{constructor(){ws=this;this.readyState=1;}close(){this.readyState=3;}send(){}};
 const a=crypto.randomUUID(),b=crypto.randomUUID();const p=createInvitePeer({ownId:id1,friendId:id2,onInvite:x=>notices.push(x),onStatus:x=>states.push(x)});
 try{const room=await p.relay(),frame=(kind,seq,request=null,edition=null,parent=null)=>pack({kind,room,request,from:id2,to:id1,seq,edition,parent,action:kind==='hello'?null:'playdate',itemId:null,nextId:null,nextEdition:null,profileCard:null});
  ws.onmessage({data:'TAMA-RELAY-READY-V1'});ws.onmessage({data:await frame('hello',1)});await waitEvent(()=>states.at(-1)?.reachable);
  ws.onmessage({data:await frame('invite',2,a,'Land')});await waitEvent(()=>notices.some(x=>x.request===a));
  ws.onmessage({data:await frame('result-canceled',3,a,'Land',a)});ws.onmessage({data:await frame('invite',4,b,'Land')});await waitEvent(()=>notices.some(x=>x.request===b));
  assert.deepEqual(notices.map(x=>x.request),[a,b]);
  await assert.rejects(p.respond('accept',null,a),/No matching/);await assert.rejects(p.respond('accept'),/No matching/);await assert.rejects(p.respond('accept','Sky',b),/exact reviewed edition/);await p.respond('accept','Land',b);
 }finally{p.close();if(prior===undefined)delete globalThis.WebSocket;else globalThis.WebSocket=prior;}
});

test('gift request metadata is independently typed, permission-bound, and never applies a game item',async()=>{
 const prior=globalThis.WebSocket;let ws;let gifts=false;const invites=[],receipts=[],states=[];
 globalThis.WebSocket=class{constructor(){ws=this;this.readyState=1;}close(){this.readyState=3;}send(){}};
 const p=createInvitePeer({ownId:id1,friendId:id2,allow:a=>a!=='gift-request'||gifts,onInvite:x=>invites.push(x),onReceipt:x=>receipts.push(x),onStatus:x=>states.push(x)});
 try{const room=await p.relay(),req=crypto.randomUUID(),frame=(kind,seq,request=null,edition=null,parent=null,action=null,itemId=null)=>pack({kind,room,request,from:id2,to:id1,seq,edition,parent,action,itemId,nextId:null,nextEdition:null,profileCard:null});
  const fixture={kind:'invite',room,request:req,from:id2,to:id1,seq:2,edition:'Neon Planets',parent:null,action:'gift-request',itemId:'royal-cape',nextId:null,nextEdition:null,profileCard:null};
  await assert.rejects(pack({...fixture,itemId:'fake-unknown'}));await assert.rejects(pack({...fixture,action:'playdate'}));await assert.rejects(pack({...fixture,kind:'counter',parent:req}));
  ws.onmessage({data:'TAMA-RELAY-READY-V1'});ws.onmessage({data:await frame('hello',1)});await waitEvent(()=>states.at(-1)?.reachable);
  await assert.rejects(p.invite('Neon Planets','gift-request','royal-cape'),/permission/);
  gifts=true;ws.onmessage({data:await pack(fixture)});await waitEvent(()=>invites.length===1);assert.equal(invites[0].itemId,'royal-cape');
  await assert.rejects(p.respond('counter','Land',req));await p.respond('accept','Neon Planets',req);assert.equal(receipts.length,0);ws.onmessage({data:await frame('result-accepted',3,req,'Neon Planets',req,'gift-request','royal-cape')});await waitEvent(()=>receipts.length===1);
  assert.deepEqual([receipts[0].requestAccepted,receipts[0].giftApplied,receipts[0].guestRun,receipts[0].unlocks],[true,false,false,false]);
  gifts=false;ws.onmessage({data:await pack({...fixture,request:crypto.randomUUID(),seq:4})});await waitEvent(()=>states.at(-1)?.reachable===false);assert.equal(invites.length,1);assert.equal(states.at(-1).reachable,false);
 }finally{p.close();if(prior===undefined)delete globalThis.WebSocket;else globalThis.WebSocket=prior;}
});
for(const reply of ['accept','counter'])for(const order of ['requester-first','recipient-first'])test('crossed cancel '+reply+' settles exactly once ('+order+')',async()=>{
 const prior=globalThis.WebSocket;const sockets=[],frames=[],events=[[],[]],notices=[[],[]],states=[[],[]],tick=()=>new Promise(r=>setTimeout(r,25));
 globalThis.WebSocket=class{constructor(){this.readyState=1;this.index=sockets.length;sockets.push(this);}close(){this.readyState=3;}send(raw){frames.push({from:this.index,raw});}};
 const create=(ownId,friendId,index)=>createInvitePeer({ownId,friendId,onInvite:x=>notices[index].push(x),onReceipt:x=>events[index].push(x),onStatus:x=>states[index].push(x)});
 const left=create(id1,id2,0),right=create(id2,id1,1);
 async function drain(prefer){for(let n=0;n<12&&frames.length;n++){const i=prefer===undefined?0:Math.max(0,frames.findIndex(f=>f.from===prefer));const f=frames.splice(i,1)[0];sockets[1-f.from].onmessage({data:f.raw});await tick();}}
 try{const r=await left.relay();await right.relay(r);for(const s of sockets)s.onmessage({data:'TAMA-RELAY-READY-V1'});for(let i=0;i<500&&!states.every(x=>x.at(-1)?.reachable);i++){await drain();await tick();}assert(states.every(x=>x.at(-1)?.reachable));
  await left.invite('Land');for(let i=0;i<500&&!notices[1].length;i++){await drain();await tick();}assert(notices[1].length);const req=notices[0][0].request;assert.equal(notices[1][0].request,req);
  await Promise.all([left.respond('cancel',null,req),right.respond(reply,reply==='accept'?'Land':'Water',req)]);
  assert.deepEqual(events[0].map(e=>e.status),['canceled']);assert.equal(events[1].length,0);
  await drain(order==='requester-first'?0:1);
  for(let attempt=0;attempt<500&&events[1].length===0;attempt++){await tick();await drain(order==='requester-first'?0:1);}
  assert.deepEqual(events[0].map(e=>e.status),['canceled']);assert.deepEqual(events[1].map(e=>e.status),['canceled']);assert.equal(notices[1].length,1);assert(events.flat().every(e=>!e.requestAccepted&&!e.guestRun));
 }finally{left.close();right.close();if(prior===undefined)delete globalThis.WebSocket;else globalThis.WebSocket=prior;}
});

for(const fault of ['unsolicited','wrong-item'])test('refuse '+fault+' positive requester result',async()=>{
 const prior=globalThis.WebSocket;let ws;const events=[],states=[],notices=[];
 globalThis.WebSocket=class{constructor(){ws=this;this.readyState=1;}close(){this.readyState=3;}send(){}};
 const p=createInvitePeer({ownId:id1,friendId:id2,onReceipt:r=>events.push(r),onStatus:r=>states.push(r),onInvite:r=>notices.push(r)});
 try{const room=await p.relay(),req=crypto.randomUUID(),frame=(kind,seq,request=null,edit=null,parent=null,action=null,item=null)=>pack({kind,room,request,from:id2,to:id1,seq,edition:edit,parent,action,itemId:item,nextId:null,nextEdition:null,profileCard:null});
  ws.onmessage({data:'TAMA-RELAY-READY-V1'});ws.onmessage({data:await frame('hello',1)});await waitEvent(()=>states.at(-1)?.reachable);
  ws.onmessage({data:await frame('invite',2,req,'Land',null,'gift-request','royal-cape')});await waitEvent(()=>notices.length===1);
  if(fault==='wrong-item')await p.respond('accept','Land',req);
  ws.onmessage({data:await frame('result-accepted',3,req,'Land',req,'gift-request',fault==='wrong-item'?'party-tiara':'royal-cape')});
  await waitEvent(()=>states.at(-1)?.reachable===false);
  assert.equal(states.at(-1).reachable,false);assert(events.every(e=>!e.requestAccepted));
 }finally{p.close();if(prior===undefined)delete globalThis.WebSocket;else globalThis.WebSocket=prior;}
});

test('profile projection is text-only, exact reviewed UUID, and never part of Hello',async()=>{
 const card=JSON.stringify({kind:'tama-friend-card',version:1,id:id2,username:'Bob',tag:'1234',bio:'plain text'});
 assert.equal(profileProjection(card,id2).username,'Bob');assert.throws(()=>profileProjection(card,id1));assert.throws(()=>profileProjection(JSON.stringify({...JSON.parse(card),screenshot:'no'}),id2));
 const base={kind:'accept',room,request,from:id2,to:id1,seq:2,edition:null,parent:request,action:'profile-request',itemId:null,nextId:null,nextEdition:null,profileCard:card};
 assert.equal((await unpack(await pack(base))).profileCard,card);
 await assert.rejects(pack({...base,kind:'invite',parent:null}));await assert.rejects(pack({...base,edition:'Land'}));await assert.rejects(pack({...base,from:id1,to:id2}));
 const old=JSON.parse(await pack(base)),payload=old[0].replace(/^\[4,/, '[3,');
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(payload))),b=>b.toString(16).padStart(2,'0')).join('');
 await assert.rejects(unpack(JSON.stringify([payload,hash])),/Unsupported/);
});

test('reviewed ICE is opt-in, bounded, and keeps credentials separate from URL and default route',async()=>{
 const {reviewedIceConfig}=await import('./peer-link.mjs');
 assert.deepEqual(reviewedIceConfig({enabled:false,url:'turn:example.test:3478',username:'me',credential:'secret'}),{iceServers:[],iceTransportPolicy:'all'});
 assert.deepEqual(reviewedIceConfig({enabled:true,url:'stun:127.0.0.1:3478'}),{iceServers:[{urls:'stun:127.0.0.1:3478'}],iceTransportPolicy:'all'});
 assert.deepEqual(reviewedIceConfig({enabled:true,url:'turns:example.test:5349?transport=tcp',username:'me',credential:'secret'}).iceServers,[{urls:'turns:example.test:5349?transport=tcp',username:'me',credential:'secret'}]);
 for(const url of ['https://example.test','turn:me:secret@example.test','stun:example.test/path','stun:example.test?transport=tcp','turns:example.test?transport=udp','turn:example.test:65536','stun:localhost#x','stun:<>','stun:example.test:0'])assert.throws(()=>reviewedIceConfig({enabled:true,url}));
 assert.throws(()=>reviewedIceConfig({enabled:true,url:'turn:example.test',username:'a'}),/username/);
 assert.throws(()=>reviewedIceConfig({enabled:true,url:'stun:example.test',username:'a',credential:'secret'}),/STUN/);
 let release,opened=0;const prior=globalThis.RTCPeerConnection;globalThis.RTCPeerConnection=class{constructor(){opened++;}};
 try{const p=createInvitePeer({ownId:id1,friendId:id2,allow:()=>new Promise(r=>release=r)}),task=p.offer({enabled:true,url:'turn:example.test',username:'a',credential:'secret'});p.close('Canceled');release(true);await assert.rejects(task,/canceled/i);assert.equal(opened,0);}
 finally{if(prior===undefined)delete globalThis.RTCPeerConnection;else globalThis.RTCPeerConnection=prior;}
});

test('selected ICE candidate types distinguish direct and TURN without addresses; ambiguity stays unknown',async()=>{
 const {classifyIcePair}=await import('./peer-link.mjs');
 const report=new Map([['transport',{type:'transport',selectedCandidatePairId:'pair'}],['pair',{type:'candidate-pair',state:'succeeded',nominated:true,localCandidateId:'l',remoteCandidateId:'r'}],['l',{candidateType:'srflx',address:'generated-private'}],['r',{candidateType:'host',address:'generated-private'}]]);
 assert.equal(classifyIcePair(report),'direct');report.get('r').candidateType='relay';assert.equal(classifyIcePair(report),'turn');report.get('r').candidateType='unknown';assert.equal(classifyIcePair(report),null);
 report.get('r').candidateType='host';report.set('other',{type:'transport',selectedCandidatePairId:'other-pair'});assert.equal(classifyIcePair(report),null);
 report.delete('other');report.get('pair').state='failed';assert.equal(classifyIcePair(report),null);
});
for(const mode of ['late-accept','late-counter','late-recipient-response','late-recipient-result'])test('absolute invite deadline defeats throttled timer: '+mode,async()=>{
 const beforeWS=globalThis.WebSocket,beforeTimeout=globalThis.setTimeout,realNow=Date.now;let ws,now=100000;const held=[],out=[],events=[],invites=[],states=[];
 globalThis.setTimeout=(fn,delay,...args)=>delay>=59000?(held.push(fn),0):beforeTimeout(fn,delay,...args);Date.now=()=>now;
 globalThis.WebSocket=class{constructor(){ws=this;this.readyState=1;}close(){this.readyState=3;}send(raw){out.push(raw);}};
 const p=createInvitePeer({ownId:id1,friendId:id2,onStatus:r=>states.push(r),onInvite:r=>invites.push(r),onReceipt:r=>events.push(r)});
 const until=async fn=>{for(let i=0;i<100&&!fn();i++)await new Promise(r=>beforeTimeout(r,5));assert(fn());};
 try{const room=await p.relay(),req=crypto.randomUUID();const frame=(kind,seq,request=null,edition=null,parent=null)=>pack({kind,room,request,from:id2,to:id1,seq,edition,parent,action:kind==='hello'?null:'playdate',itemId:null,nextId:null,nextEdition:null,profileCard:null});
  ws.onmessage({data:'TAMA-RELAY-READY-V1'});ws.onmessage({data:await frame('hello',1)});await until(()=>states.at(-1)?.reachable);
  if(mode==='late-accept'||mode==='late-counter'){
   await p.invite('Land');const original=invites.at(-1).request;now+=120000;
   ws.onmessage({data:await frame(mode==='late-accept'?'accept':'counter',2,mode==='late-accept'?original:req,mode==='late-accept'?'Land':'Water',original)});
   await until(()=>events.length>0);assert.deepEqual(events.map(x=>x.status),['timed-out']);assert.equal(invites.length,1);
  }else{
   ws.onmessage({data:await frame('invite',2,req,'Land')});await until(()=>invites.length===1);
   if(mode==='late-recipient-result')await p.respond('accept','Land',req);
   now+=60000;
   if(mode==='late-recipient-response')await assert.rejects(p.respond('accept','Land',req),/expired/);
   else ws.onmessage({data:await frame('result-accepted',3,req,'Land',req)});
   await until(()=>events.length>0);assert.deepEqual(events.map(x=>x.status),['unconfirmed']);
  }
  assert(events.every(x=>!x.requestAccepted&&!x.guestRun));assert(held.length>=1);
 }finally{p.close();globalThis.setTimeout=beforeTimeout;Date.now=realNow;if(beforeWS===undefined)delete globalThis.WebSocket;else globalThis.WebSocket=beforeWS;}
});
for(const mode of ['wall-rollback','async-permission'])test('invite deadline survives '+mode,async()=>{
 let wall=100000,mono=10,ws,hold=false,release,started;const prior=globalThis.WebSocket,events=[],invites=[],states=[];const ready=new Promise(r=>started=r);
 globalThis.WebSocket=class{constructor(){ws=this;this.readyState=1;}close(){this.readyState=3;}send(){}};
 const p=createInvitePeer({ownId:id1,friendId:id2,clock:()=>wall,monotonic:()=>mono,onStatus:r=>states.push(r),onInvite:r=>invites.push(r),onReceipt:r=>events.push(r),allow:async action=>{if(hold&&action==='playdate'){hold=false;started();await new Promise(r=>release=r);}return true;}});
 const until=async fn=>{for(let i=0;i<100&&!fn();i++)await new Promise(r=>setTimeout(r,5));assert(fn());};
 try{const room=await p.relay();const frame=(kind,seq,req=null,edition=null,parent=null)=>pack({kind,room,request:req,from:id2,to:id1,seq,edition,parent,action:kind==='hello'?null:'playdate',itemId:null,nextId:null,nextEdition:null,profileCard:null});ws.onmessage({data:'TAMA-RELAY-READY-V1'});ws.onmessage({data:await frame('hello',1)});await until(()=>states.at(-1)?.reachable);await p.invite('Land');const req=invites[0].request;
  if(mode==='wall-rollback'){wall-=50000;mono+=60000;}
  else hold=true;
  ws.onmessage({data:await frame('accept',2,req,'Land',req)});if(mode==='async-permission'){await ready;wall+=60000;release();}
  await until(()=>events.length>0);assert.deepEqual(events.map(x=>x.status),['timed-out']);
 }finally{p.close();if(prior===undefined)delete globalThis.WebSocket;else globalThis.WebSocket=prior;}
});
test('expired pinned invite from stale epoch cannot close a replacement connection',async()=>{
 const {generateLocalProof,verifiedPublic}=await import('./peer-proof.mjs');const local=await generateLocalProof(),remote=await generateLocalProof();const pin={local,peerProof:remote.proof,peerPublic:await verifiedPublic(remote.proof)};
 const prior=globalThis.WebSocket,sockets=[],states=[];let wall=100000,mono=0,release,started;const held=new Promise(r=>started=r);
 globalThis.WebSocket=class{constructor(){this.readyState=1;sockets.push(this);}close(){this.readyState=3;}send(){}};
 const p=createInvitePeer({ownId:id1,friendId:id2,pin,clock:()=>wall,monotonic:()=>mono,onStatus:r=>states.push(r),allow:async action=>{if(action==='playdate'){started();await new Promise(r=>release=r);}return true;}});
 try{await p.relay();const stale=p.invite('Land');await held;wall+=120000;mono+=120000;await p.relay();const replacement=sockets[1];assert.equal(replacement.readyState,1);release();await assert.rejects(stale,/active|expired/);assert.equal(replacement.readyState,1);assert.notEqual(states.at(-1).state,'Invitation expired before signed send.');}
 finally{p.close();if(prior===undefined)delete globalThis.WebSocket;else globalThis.WebSocket=prior;}
});

for(const order of [0,1])test('simultaneous offers settle deterministic requester without disconnect ('+order+')',async()=>{
 const old=globalThis.WebSocket,sockets=[],queue=[],events=[[],[]],notices=[[],[]],states=[[],[]];
 const tick=()=>new Promise(r=>setTimeout(r,20));
 globalThis.WebSocket=class{constructor(){this.readyState=1;this.i=sockets.length;sockets.push(this);}close(){this.readyState=3;}send(raw){queue.push({from:this.i,raw});}};
 const make=(ownId,friendId,i)=>createInvitePeer({ownId,friendId,onInvite:x=>notices[i].push(x),onReceipt:x=>events[i].push(x),onStatus:x=>states[i].push(x)});
 const left=make(id1,id2,0),right=make(id2,id1,1);
 async function drain(prefer){for(let n=0;n<20&&queue.length;n++){const i=Math.max(0,queue.findIndex(f=>f.from===prefer));const f=queue.splice(i,1)[0];sockets[1-f.from].onmessage({data:f.raw});await tick();}}
 try{
  const room=await left.relay();await right.relay(room);for(const s of sockets)s.onmessage({data:'TAMA-RELAY-READY-V1'});for(let i=0;i<500&&!states.every(x=>x.at(-1)?.reachable);i++){await drain(order);await tick();}assert(states.every(x=>x.at(-1)?.reachable));
  await Promise.all([left.invite('Land'),right.invite('Sky')]);const winner=notices[0][0].request,loser=notices[1][0].request;
  await drain(order);for(let i=0;i<500&&(events[0].length===0||notices[1].at(-1)?.direction!=='incoming');i++){await tick();await drain(order);}
  assert(states.every(s=>s.at(-1).reachable));assert.equal(notices[1].at(-1).request,winner);assert.equal(notices[1].at(-1).direction,'incoming');
  assert(events.every(e=>e.length===1&&e[0].request===loser&&e[0].status==='canceled'));
  await right.respond('accept','Land',winner);await drain(order);for(let i=0;i<500&&events[1].length<2;i++){await tick();await drain(order);}
  assert(events.every(e=>e.length===2&&e[1].request===winner&&e[1].status==='accepted'&&!e[1].guestRun&&!e[1].unlocks));
 }finally{left.close();right.close();if(old===undefined)delete globalThis.WebSocket;else globalThis.WebSocket=old;}
});

for(const direction of ['outbound','inbound'])test('closed session permission hold cannot starve new '+direction+' handshake',async()=>{
 const prior=globalThis.WebSocket,sockets=[],states=[],invites=[],receipts=[];
 let held=false,release,mark;const entered=new Promise(r=>mark=r);
 globalThis.WebSocket=class{constructor(){this.readyState=1;this.frames=[];sockets.push(this);}close(){this.readyState=3;}send(raw){this.frames.push(raw);}};
 const p=createInvitePeer({ownId:id1,friendId:id2,onStatus:r=>states.push(r),onInvite:r=>invites.push(r),onReceipt:r=>receipts.push(r),allow:async action=>{if(held&&action==='playdate'){held=false;mark();await new Promise(r=>release=r);}return true;}});
 const until=async fn=>{for(let i=0;i<100&&!fn();i++)await new Promise(r=>setTimeout(r,5));assert(fn());};
 const frame=(room,kind,seq,request=null,edition=null)=>pack({kind,room,request,from:id2,to:id1,seq,edition,parent:null,action:kind==='hello'?null:'playdate',itemId:null,nextId:null,nextEdition:null,profileCard:null});
 let oldTask;
 try{
  const first=await p.relay();const old=sockets[0];
  old.onmessage({data:'TAMA-RELAY-READY-V1'});old.onmessage({data:await frame(first,'hello',1)});await until(()=>states.at(-1)?.reachable);
  held=true;
  if(direction==='outbound'){oldTask=p.invite('Land');oldTask.catch(()=>{});}
  else old.onmessage({data:await frame(first,'invite',2,crypto.randomUUID(),'Land')});
  await entered;old.onclose();assert.equal(states.at(-1).reachable,false);
  const second=await p.relay(),replacement=sockets[1];
  replacement.onmessage({data:'TAMA-RELAY-READY-V1'});replacement.onmessage({data:await frame(second,'hello',1)});
  await until(()=>states.at(-1)?.reachable&&states.at(-1).room===second);
  assert.equal(replacement.frames.length,1);const hello=await unpack(replacement.frames[0]);assert.equal(hello.kind,'hello');assert.equal(hello.seq,1);assert.equal(hello.room,second);
  release();if(oldTask)await assert.rejects(oldTask,/active|expired|closed/i);
  await new Promise(r=>setTimeout(r,30));assert.equal(invites.length,0);assert.equal(receipts.length,0);assert.equal(replacement.frames.length,1);assert.equal(replacement.readyState,1);
  await p.invite('Sky');assert.equal((await unpack(replacement.frames[1])).seq,2);assert.equal(invites.length,1);
 }finally{release?.();p.close();if(prior===undefined)delete globalThis.WebSocket;else globalThis.WebSocket=prior;}
});
