import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const src=readFileSync(process.env.TAMA_WORKER_SOURCE||new URL('../sw.js',import.meta.url),'utf8'),code=src.slice(src.indexOf('const isSocialClient='),src.indexOf("self.addEventListener('message',event=>{if(event.data==='offline-verify-version')")),scope='https://app.example.invalid/tama-all/',id='11111111-1111-4111-8111-111111111111',friendId='22222222-2222-4222-8222-222222222222',intent='33333333-3333-4333-8333-333333333333',pin='a'.repeat(43),ownPin='b'.repeat(43);
function setup(mode='found',rowStatus='pending',policy={}){
 const log=[],handlers={};const make=(id,path='social/')=>({id,type:'window',url:new URL(path,scope).href,postMessage(v){log.push(['message',id,v.id]);}});
 const other=make('other'),owner=make('owner'),returned=make('owner',mode==='navigated'?'home/':'social/');
 owner.focus=async()=>{log.push(['focus','owner']);if(mode==='closed'||mode==='open-refused')throw Error('gone');return mode==='undefined'?undefined:returned;};owner.postMessage=()=>assert.fail('Use focus() return client');
 let reads=0;const idb={open(name){const req={};queueMicrotask(()=>{req.result={close(){},transaction(){const tx={objectStore(){return {put(){},get(key){const query={};queueMicrotask(()=>{
   if(name==='tama-social-v1')query.result={revision:policy.revision??1,profile:{id:policy.ownerId??id},friends:{[friendId]:{id:friendId,playdates:policy.playdates!==false,gifts:policy.gifts===true,...(policy.currentPin?{proof:{fingerprint:policy.currentPin}}:{})}},blocked:policy.blocked?{[friendId]:true}:{}};
   else if(name==='tama-social-identity-keys-v1')query.result=policy.currentOwnPin?{proof:{fingerprint:policy.currentOwnPin}}:null;
   else if(key==='__tama-social-notification-consent-v1')query.result={kind:'tama-invite-consent-v1',intent:policy.intent??intent,enabled:policy.enabled!==false};
   else {const status=Array.isArray(rowStatus)?rowStatus[Math.min(reads++,rowStatus.length-1)]:rowStatus;query.result={id:key,room:id,friendId,status,action:policy.action??'playdate',routing:policy.binding===false?null:{ownerId:id,policyRevision:1,friendFingerprint:policy.admittedPin??null,ownerFingerprint:policy.admittedPin?ownPin:null},receivedAt:Date.now()-1,expires:Date.now()+60000};if(status==='expired'){query.result.status='pending';query.result.expires=Date.now()-1;}}
   query.onsuccess?.();tx.oncomplete?.();});return query;}};}};return tx;}};req.onsuccess?.();});return req;}};
 runInNewContext(code,{URL,indexedDB:idb,self:{registration:{scope},addEventListener:(t,f)=>handlers[t]=f,clients:{matchAll:async()=>{if(mode==='match-refused')throw Error('discovery unavailable');return mode==='missing'?[other]:[other,owner];},openWindow:async u=>{log.push(['inbox',u]);if(mode==='open-refused')throw Error('no activation');}}}});return {log,handlers,owner,other};
}
async function click(h,ownerClientId='owner',req=id,version=2){let job;h.handlers.notificationclick({notification:{data:{v:version,kind:'tama-invite',id:req,ownerClientId,intent},close(){h.log.push(['close']);}},waitUntil(p){job=p;}});await job;}
test('notification targets exact source client, not first social tab',async()=>{const h=setup();await click(h);assert.deepEqual(h.log,[['close'],['focus','owner'],['message','owner',id]]);});
test('stale or navigated source uses fixed scoped read-only URL',async()=>{for(const m of ['missing','closed','undefined','navigated']){const h=setup(m);await click(h);assert.deepEqual(h.log.at(-1),['inbox',scope+'social/?invite='+id]);assert(!h.log.some(x=>x[0]==='message'));}});
test('source-client reply derives from real window source, not input',()=>{const h=setup(),out=[];const request=source=>h.handlers.message({source,data:{kind:'tama-invite-client',v:1,clientId:'injected'},ports:[{postMessage:v=>out.push(v.clientId)}]});request(h.owner);request({...h.owner,url:'https://other.example.invalid/social/'});request({...h.owner,url:scope+'wrong/'});request({...h.owner,type:'worker'});assert.deepEqual(out,['owner']);});
test('terminal or expired durable invite cannot focus or open',async()=>{for(const status of ['declined','expired']){const h=setup('found',status);await click(h);assert.deepEqual(h.log,[['close']]);}});
test('invite canceled during window discovery is refused before focus',async()=>{const h=setup('found',['pending','canceled']);await click(h);assert.deepEqual(h.log,[['close']]);});
test('invalid invite ID never focuses or opens',async()=>{const h=setup();await click(h,'owner','untrusted');assert.deepEqual(h.log,[['close']]);});
test('cached notification cannot scroll to a different live invite',async()=>{
 const peer=readFileSync(new URL('./peer-page.mjs',import.meta.url),'utf8'),fn=peer.slice(peer.indexOf('async function openInbox('),peer.indexOf('function redrawInvite('));
 const nodes=new Map(),log=[],old='22222222-2222-4222-8222-222222222222',room='room',friendId='friend';
 const ctx={wakeEpoch:0,cancelWake:()=>{},permitted:()=>true,inviteDeadlineOpen:()=>true,reachable:true,incomingReady:true,currentInvite:{request:id,direction:'incoming',room,friendId},getIncoming:async r=>({id:r,room,friendId,edition:'Land',action:'playdate'}),$:name=>{if(!nodes.has(name))nodes.set(name,{textContent:'',scrollIntoView(){log.push(name);}});return nodes.get(name);}};
 const open=runInNewContext(fn+'\nopenInbox',ctx);await open(old);assert.equal(log.pop(),'inbox');assert.match(nodes.get('inbox').textContent,/Cached inbox only/);await open(id);assert.equal(log.pop(),'incomingPanel');assert.match(nodes.get('inbox').textContent,/live request/);ctx.currentInvite.awaitingResult=true;await open(id);assert.equal(log.pop(),'inbox');
});

test('durable opt-out, old intent, revoked/blocked friend, wrong action and legacy notification refuse click',async()=>{for(const p of [{enabled:false},{intent:id},{playdates:false},{blocked:true},{action:'gift-request',gifts:false},{action:'profile-request'}]){const h=setup('found','pending',p);await click(h);assert.deepEqual(h.log,[['close']]);}const old=setup();await click(old,'owner',id,1);assert.deepEqual(old.log,[['close']]);});

test('v2 notification bound to admitted profile and pinned friend/local key; key forget and owner change refuse',async()=>{for(const p of [{binding:false},{revision:2},{ownerId:friendId},{admittedPin:pin},{admittedPin:pin,currentPin:pin},{admittedPin:pin,currentPin:'c'.repeat(43),currentOwnPin:ownPin}]){const h=setup('found','pending',p);await click(h);assert.deepEqual(h.log,[['close']]);}const exact=setup('found','pending',{admittedPin:pin,currentPin:pin,currentOwnPin:ownPin});await click(exact);assert.deepEqual(exact.log,[['close'],['focus','owner'],['message','owner',id]]);});

test('browser focus and open permission failures complete normally without invite mutation or wrong client',async()=>{
 const h=setup('open-refused');await click(h);assert.deepEqual(h.log,[['close'],['focus','owner'],['inbox',scope+'social/?invite='+id]]);
 const unavailable=setup('match-refused');await click(unavailable);assert.deepEqual(unavailable.log,[['close']]);
});
