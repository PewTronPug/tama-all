import {createPinnedSession} from './peer-proof.mjs';
import {parseCard} from './profile-store.mjs';
// Manual local WebRTC signaling; no STUN/TURN or external signaling by default.
// This is an invite channel, never a stock transfer or guest save writer.
export const EDITIONS=Object.freeze(['Land','Water','Sky','Jade Forest','Tropics','Glacier','Neon Planets']);
// These are catalog references only, not payloads, prices, inventory or stock eligibility.
export const GIFT_ITEMS=Object.freeze({'party-tiara':'Party Tiara','impressive-beard':'Impressive Beard','royal-cape':'Royal Cape','luxury-bath':'Luxury Bath'});
const validAction=(action,itemId)=>action==='playdate'||action==='profile-request'?itemId===null:action==='gift-request'&&typeof itemId==='string'&&Object.hasOwn(GIFT_ITEMS,itemId);
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const id=x=>typeof x==='string'&&UUID.test(x);const enc=new TextEncoder();
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const decisions=['accepted','declined','canceled','timed-out','countered'];const kinds=['hello','invite','accept','decline','counter',...decisions.map(d=>'result-'+d)];
const fields=['kind','room','request','from','to','seq','edition','parent','action','itemId','nextId','nextEdition','profileCard'];
const prefix=f=>JSON.stringify([4,...fields.map(k=>f[k])]);
function validate(f){
 if(!kinds.includes(f.kind)||!id(f.room)||!id(f.from)||!id(f.to)||f.from===f.to||!Number.isSafeInteger(f.seq)||f.seq<1)throw Error('Invalid invite identity.');
 if(f.kind==='hello'){if(f.request!==null||f.edition!==null||f.parent!==null||f.action!==null||f.itemId!==null||f.nextId!==null||f.nextEdition!==null||f.profileCard!==null||f.seq!==1)throw Error('Invalid hello.');return;}
 if(!id(f.request)||(f.action==='profile-request'?f.edition!==null:!EDITIONS.includes(f.edition))||((f.kind==='invite')?f.parent!==null:!id(f.parent)))throw Error('Invalid Paradise request frame.');
 if(!validAction(f.action,f.itemId)||f.kind==='counter'&&f.action!=='playdate')throw Error('Invalid action or gift reference.');
 if(f.kind==='result-countered'){if(f.action!=='playdate'||!id(f.nextId)||f.nextId===f.request||!EDITIONS.includes(f.nextEdition))throw Error('Invalid counter result.');}
 else if(f.nextId!==null||f.nextEdition!==null)throw Error('Unexpected counter result fields.');
 if(f.action==='profile-request'&&(f.kind==='accept'||f.kind==='result-accepted')){
  profileProjection(f.profileCard,f.kind==='accept'?f.from:f.to);
 }else if(f.profileCard!==null)throw Error('Unexpected profile projection.');

}
export function profileProjection(text,expectedId){
 if(typeof text!=='string'||enc.encode(text).length>2048)throw Error('Invalid profile projection size.');
 const raw=JSON.parse(text),card=parseCard(text);
 if(card.id!==expectedId||![1,2].includes(raw.version)||raw.version===2&&raw.avatar!==null)throw Error('Profile projection is not the reviewed text-only identity.');
 return card;
}
export async function pack(f){validate(f);const payload=prefix(f);return JSON.stringify([payload,await hash(payload)]);}
export async function unpack(raw){
 if(typeof raw!=='string'||enc.encode(raw).length>4096)throw Error('Invite frame too large.');
 const a=JSON.parse(raw);if(!Array.isArray(a)||a.length!==2||typeof a[0]!=='string'||typeof a[1]!=='string'||!/^[a-f0-9]{64}$/.test(a[1])||await hash(a[0])!==a[1])throw Error('Invite checksum mismatch.');
 const b=JSON.parse(a[0]);if(!Array.isArray(b)||b.length!==fields.length+1||b[0]!==4)throw Error('Unsupported invite schema.');
 const f=Object.fromEntries(fields.map((k,i)=>[k,b[i+1]]));validate(f);if(prefix(f)!==a[0])throw Error('Noncanonical invite frame.');return Object.freeze(f);
}
export function parseSignal(text,type,room=null){
 if(typeof text!=='string'||enc.encode(text).length>65536)throw Error('Signal is missing or too large.');
 const x=JSON.parse(text);
 if(!x||Object.keys(x).sort().join(',')!=='desc,room,v'||x.v!==1||!id(x.room)||room&&x.room!==room||!x.desc||Object.keys(x.desc).sort().join(',')!=='sdp,type'||x.desc.type!==type||typeof x.desc.sdp!=='string'||x.desc.sdp.length<20||!x.desc.sdp.startsWith('v=0'))throw Error('Incorrect signaling room or type.');
 return x;
}
// Secure relay is opt-in and uses only the app's own HTTPS origin. No
// pasted endpoint, implicit external service, automatic fallback, or query token.
export function relayEndpoint(mode,appBase,origin){
 if(mode==='local')return 'ws://127.0.0.1:8770/social/';
 if(mode!=='secure')throw Error('Invalid relay transport.');
 const base=new URL(appBase);
 if(base.protocol!=='https:'||base.origin!==origin||base.username||base.password||base.search||base.hash||!base.pathname.endsWith('/'))throw Error('Secure relay needs this app’s own HTTPS origin.');
 const endpoint=new URL('social-relay/',base);endpoint.protocol='wss:';return endpoint.href;
}
// An optional, explicitly reviewed operator endpoint. Never use an external
// ICE server by default, put TURN credentials in signals, or persist them.
export function reviewedIceConfig(options={}){
 const {enabled=false,url='',username='',credential=''}=options;
 if(enabled!==true)return {iceServers:[],iceTransportPolicy:'all'};
 if(typeof url!=='string'||url.length>512||typeof username!=='string'||typeof credential!=='string'||username.length>256||credential.length>256||/[\x00-\x1f\x7f]/.test(username+credential))throw Error('Invalid ICE server details.');
 const m=/^(stun|stuns|turn|turns):(\[[0-9a-fA-F:.]+\]|[A-Za-z0-9.-]+)(?::([1-9][0-9]{0,4}))?(?:\?transport=(udp|tcp))?$/.exec(url);
 if(!m||m[3]&&Number(m[3])>65535||m[1].startsWith('stun')&&m[4]||m[1]==='turns'&&m[4]==='udp')throw Error('Enter one valid STUN or TURN URL with no embedded credentials.');
 try{const h=new URL('https://'+m[2]);if(!h.hostname||h.username||h.password||h.pathname!=='/')throw Error();}catch{throw Error('Invalid ICE server host.');}
 const turn=m[1].startsWith('turn');
 if(turn?(!username||!credential):(username||credential))throw Error(turn?'TURN needs a reviewed username and password.':'STUN does not accept TURN credentials.');
 return {iceServers:[turn?{urls:url,username,credential}:{urls:url}],iceTransportPolicy:'all'};
}
// Route classification uses only selected ICE candidate types, not IPs,
// ports, SDP, URLs or identity. Ambiguous/stale reports stay unknown.
export function classifyIcePair(report){
 if(!report||typeof report.values!=='function'||typeof report.get!=='function')return null;
 const rows=[...report.values()],selected=rows.filter(r=>r.type==='transport'&&typeof r.selectedCandidatePairId==='string');
 const ids=[...new Set(selected.map(r=>r.selectedCandidatePairId))];
 const pairs=ids.length?ids.map(id=>report.get(id)):rows.filter(r=>r.type==='candidate-pair'&&r.state==='succeeded'&&r.nominated===true);
 if(pairs.length!==1||pairs[0]?.type!=='candidate-pair'||pairs[0].state!=='succeeded')return null;
 const pair=pairs[0],local=report.get(pair.localCandidateId),remote=report.get(pair.remoteCandidateId);
 const types=[local?.candidateType,remote?.candidateType];if(!types.every(t=>['host','srflx','prflx','relay'].includes(t)))return null;
 return types.includes('relay')?'turn':'direct';
}
function waitIce(pc,signal){
 if(pc.iceGatheringState==='complete')return Promise.resolve();
 return new Promise((resolve,reject)=>{
  const stop=()=>done(Error('Link canceled.')),timer=setTimeout(()=>done(Error('ICE gathering timed out.')),15000);
  function done(err){clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',change);signal?.removeEventListener('abort',stop);err?reject(err):resolve();}
  function change(){if(pc.iceGatheringState==='complete')done();}
  pc.addEventListener('icegatheringstatechange',change);signal?.addEventListener('abort',stop,{once:true});if(signal?.aborted)stop();else change();
 });
}
export function createInvitePeer({ownId,friendId,onStatus=()=>{},onInvite=()=>{},onReceipt=()=>{},onPending=()=>{},pin=null,allow=async()=>true,clock=()=>Date.now(),monotonic=()=>performance.now()}){
 if(!id(ownId)||!id(friendId)||ownId===friendId)throw Error('Choose one reviewed friend card.');
 let pc=null,dc=null,room=null,role=null,transport='direct',routeKind=null,connected=false,helloSent=false,helloReceived=false,helloStarted=false,auth=null,pinStart=null,proofTimer=null,seq=0,remoteSeq=0,epoch=0,abort=null,timer=null,disconnectTimer=null,connectTimer=null,pending=null,receiveTail=Promise.resolve(),sendTail=Promise.resolve(),routeTimer=null,routeProbe=0,routeRetries=0;
 const requests=new Set(),terminals=new Map();const claimRequest=id=>{if(requests.size>=512||requests.has(id))throw Error('Duplicate or too many invitation identifiers; begin a new reviewed link.');requests.add(id);};
 const status=(s)=>onStatus({state:s,reachable:connected,room,transport,route:routeKind,keyVerified:Boolean(connected&&pin&&auth?.ready())});
 const close=(why='Closed')=>{epoch++;sendTail=Promise.resolve();receiveTail=Promise.resolve();connected=false;routeKind=null;clearTimeout(timer);clearTimeout(disconnectTimer);clearTimeout(connectTimer);clearTimeout(proofTimer);clearTimeout(routeTimer);routeTimer=null;routeProbe++;routeRetries=0;pending=null;abort?.abort();try{dc?.close();}catch{}try{pc?.close();}catch{}pc=dc=room=role=null;helloSent=helloReceived=helloStarted=false;auth=null;pinStart=null;seq=remoteSeq=0;requests.clear();terminals.clear();status(why);};
 // Wall time catches sleep; monotonic time catches wall-clock rollback. A
 // timer is merely a wake-up mechanism, not authority for accepting a reply.
 const TIMEOUT=60000;
 const publicInvite=p=>{const {sendPromise,...fields}=p;return {...fields,room,friendId};};
 const newPending=fields=>({...fields,wallDeadline:clock()+TIMEOUT,monoDeadline:monotonic()+TIMEOUT});
 const remaining=p=>Math.min(p.wallDeadline-clock(),p.monoDeadline-monotonic());
 const expired=p=>{const n=remaining(p);return !Number.isFinite(n)||n<=0;};
 const receipt=(p,status)=>({request:p.request,edition:p.edition,action:p.action,itemId:p.itemId,direction:p.direction,profileCard:p.action==='profile-request'&&p.direction==='outgoing'&&status==='accepted'?p.profileCard:null,status,requestAccepted:status==='accepted',giftApplied:false,guestRun:false,guestVerified:false,unlocks:false});
 const exact=(f,p)=>f.request===p.request&&f.parent===p.request&&f.edition===p.edition&&f.action===p.action&&f.itemId===p.itemId;
 const remember=(p,decision,nextId=null,nextEdition=null)=>{const t=Object.freeze({...p,decision,nextId,nextEdition});terminals.set(p.request,t);return t;};
 const resultPayload=t=>({request:t.request,parent:t.request,edition:t.edition,action:t.action,itemId:t.itemId});
 const sendResult=(t,initial=false)=>send('result-'+t.decision,{...resultPayload(t),nextId:t.nextId,nextEdition:t.nextEdition,profileCard:t.action==='profile-request'&&t.decision==='accepted'?t.profileCard:null},()=>terminals.get(t.request)===t&&(!initial||t.decision==='timed-out'||!expired(t)));
 async function decide(prev,decision){if(pending!==prev||prev.direction!=='outgoing')throw Error('Request decision changed.');
  if(expired(prev))decision='timed-out';
  pending=null;clearTimeout(timer);const token=epoch,t=remember(prev,decision);
  try{if(prev.sent!==false)await sendResult(t,true);if(epoch===token&&terminals.get(t.request)===t)onReceipt(receipt(prev,decision));}
  catch(e){if(epoch===token)close('Request result could not be confirmed.');throw e;}
 }
 async function expireCurrent(prev){if(pending!==prev||!expired(prev))return false;
  if(prev.direction==='outgoing'){await decide(prev,'timed-out');return true;}
  pending=null;clearTimeout(timer);remember(prev,'unconfirmed');onReceipt(receipt(prev,'unconfirmed'));return true;
 }
 const expire=()=>{clearTimeout(timer);const prev=pending;if(!prev)return;
  if(expired(prev)){void expireCurrent(prev).catch(()=>{});return;}
  timer=setTimeout(()=>{if(pending!==prev)return;if(expired(prev))void expireCurrent(prev).catch(()=>{});else expire();},Math.max(1,Math.ceil(remaining(prev))));
 };
 const verify=async(action=null)=>{if(!await allow(action))throw Error('Friend permission is not enabled or was revoked.');};
 const send=(kind,{request=null,edition=null,parent=null,action=null,itemId=null,nextId=null,nextEdition=null,profileCard=null}={},owns=()=>true)=>{
  const currentEpoch=epoch,owned=dc,ownedAuth=auth,ownedRoom=room;
  const checkCurrent=()=>{if(epoch!==currentEpoch||dc!==owned||room!==ownedRoom||auth!==ownedAuth||!owns()||owned?.readyState!=='open'||kind!=='hello'&&!connected)throw Error('Peer link is not active or action expired.');};
  const task=sendTail.then(async()=>{if(epoch!==currentEpoch)throw Error('Peer link is not active.');await verify(action);checkCurrent();
   const raw=await pack({kind,room:ownedRoom,request,from:ownId,to:friendId,seq:seq+1,edition,parent,action,itemId,nextId,nextEdition,profileCard});checkCurrent();const wire=pin?await ownedAuth.wrap(raw):raw;checkCurrent();await verify(action);checkCurrent();owned.send(wire);seq++;
  });
  sendTail=task.catch(()=>{});return task;
 };
 function readyStatus(){
  const base=transport==='relay'?'Reachable via local relay (not direct P2P)':transport==='secure-relay'?'Reachable via HTTPS relay (not direct P2P)':transport==='configured-webrtc'?'Reachable via WebRTC with configured ICE':'Reachable via reviewed manual browser link';
  status(base+(pc?(routeKind==='direct'?' · last observed direct ICE pair':routeKind==='turn'?' · last observed TURN route':' · ICE route not classified'):'')+(pin?' · pinned key verified':' · unverified card identity'));
 }
 async function updateRoute(){const token=epoch,owned=pc,probe=++routeProbe;if(!owned||!connected||typeof owned.getStats!=='function')return;
  clearTimeout(routeTimer);routeTimer=null;let next=null;
  try{next=classifyIcePair(await owned.getStats());}catch{/* No unobserved route claim. */}
  if(epoch!==token||pc!==owned||!connected||probe!==routeProbe)return;
  if(next){routeRetries=0;if(next!==routeKind){routeKind=next;readyStatus();}return;}
  // Statistics may omit the selected candidate until after DTLS/DataChannel
  // readiness. Bound retries, and retain only the last actually observed route.
  if(++routeRetries<=6)routeTimer=setTimeout(()=>{routeTimer=null;void updateRoute();},250);
 }
 function beginRouteProbe(){routeRetries=0;void updateRoute();}
 function markReady(){if(helloSent&&helloReceived&&!connected){clearTimeout(connectTimer);connected=true;readyStatus();beginRouteProbe();}}
 function beginHello(token){if(token!==epoch||helloStarted)return;helloStarted=true;clearTimeout(proofTimer);void send('hello').then(()=>{if(token===epoch){helloSent=true;markReady();}}).catch(e=>{if(token===epoch)close(e.message);});}
 function receive(raw,token){
  receiveTail=receiveTail.then(async()=>{if(token!==epoch)return;const owned=dc,ownedAuth=auth,ownedPinStart=pinStart;
   const current=()=>epoch===token&&dc===owned&&auth===ownedAuth&&owned?.readyState==='open';
   if(!current())return;
   if(pin){if(!ownedAuth)throw Error('Pinned handshake missing.');if(!ownedAuth.ready()){await ownedPinStart;if(!current())return;await verify(null);if(!current())return;if(await ownedAuth.handshake(raw)&&current())beginHello(token);return;}raw=await ownedAuth.unwrap(raw);if(!current())return;}const f=await unpack(raw);if(!current())return;await verify(f.action);
   if(!current())return;
   if(f.from!==friendId||f.to!==ownId||f.room!==room||f.seq!==remoteSeq+1)throw Error('Unexpected, replayed or wrong-peer frame.');
   remoteSeq=f.seq;
   if(f.kind==='hello'){if(helloReceived)throw Error('Duplicate hello.');helloReceived=true;markReady();return;}
   if(!connected)throw Error('Handshake is incomplete.');
   let expiredRequest=null;const before=pending;if(before&&expired(before)){expiredRequest=before.request;await expireCurrent(before);if(epoch!==token)return;}
   if(f.kind==='invite'){
    claimRequest(f.request);
    const incoming=newPending({request:f.request,edition:f.edition,action:f.action,itemId:f.itemId,direction:'incoming'});
    // Crossed offers are legitimate on one ordered channel. Await any
    // already-started local send so signed sequence numbers are not skipped.
    const crossing=pending;
    if(crossing?.direction==='outgoing'&&crossing.sent===false&&crossing.sendPromise){
     try{await crossing.sendPromise;}catch{/* The local sender handles refusal. */}
     if(epoch!==token)return;
    }
    if(pending){
     if(pending.direction!=='outgoing'||pending!==crossing&&crossing)throw Error('A playdate invitation is already pending.');
     // Both peers use the exact same ordering of requester identity. No
     // invite is accepted automatically, even if planets/actions match.
     if(ownId<friendId){remember(incoming,'collision-wait');return;}
     await decide(pending,'canceled');if(epoch!==token)return;
    }
    if(pending)throw Error('Invitation changed during crossed-offer settlement.');
    pending=incoming;expire();if(pending)onInvite(publicInvite(pending));return;
   }
   if(f.kind.startsWith('result-')){
    const decision=f.kind.slice(7),old=terminals.get(f.request);
    if(old){if(!exact(f,old)||old.direction!=='incoming')throw Error('Wrong request result.');
     if(old.decision==='collision-wait'&&['canceled','timed-out'].includes(decision)){remember(old,decision);onReceipt(receipt(old,decision));return;}
     if(old.decision==='unconfirmed'||old.decision===decision&&old.nextId===f.nextId&&old.nextEdition===f.nextEdition&&(!f.profileCard||old.profileCard===f.profileCard))return;throw Error('Conflicting terminal request result.');}
    const prev=pending;if(!prev||prev.direction!=='incoming'||!exact(f,prev))throw Error('Unknown request result.');
    if(decision==='accepted'&&prev.proposal!=='accept'||decision==='declined'&&prev.proposal!=='decline'||decision==='countered'&&(prev.proposal!=='counter'||prev.nextId!==f.nextId||prev.nextEdition!==f.nextEdition))throw Error('Unapproved result from requester.');
    if(decision==='accepted'&&prev.action==='profile-request'&&prev.profileCard!==f.profileCard)throw Error('Profile result differs from approved projection.');
    pending=null;clearTimeout(timer);remember(prev,decision,f.nextId,f.nextEdition);
    if(decision==='countered'){pending=newPending({request:f.nextId,edition:f.nextEdition,action:prev.action,itemId:prev.itemId,direction:'outgoing'});expire();}
    onReceipt(receipt(prev,decision));if(decision==='countered'&&pending)onInvite(publicInvite(pending));return;
   }
   if(f.kind==='counter'){
    const prior=terminals.get(f.parent);
    if(prior){if(prior.direction!=='outgoing'||prior.action!==f.action||prior.itemId!==f.itemId||prior.decision==='countered'&&(prior.nextId!==f.request||prior.nextEdition!==f.edition))throw Error('Unexpected terminal counter.');if(expiredRequest!==f.parent)await sendResult(prior);return;}
    if(!pending||pending.request!==f.parent||pending.direction!=='outgoing'||pending.action!=='playdate'||f.action!==pending.action||f.itemId!==pending.itemId||f.request===f.parent)throw Error('Unexpected counter-invite.');
    claimRequest(f.request);const prev=pending,token=epoch,t=remember(prev,'countered',f.request,f.edition);clearTimeout(timer);
    const next=newPending({request:f.request,edition:f.edition,action:f.action,itemId:f.itemId,direction:'incoming',admitting:true});pending=next;
    await sendResult(t,true);if(epoch!==token||pending!==next)return;delete next.admitting;expire();onReceipt(receipt(prev,'countered'));if(pending===next)onInvite(publicInvite(next));return;
   }
   const old=terminals.get(f.request);
   if(old){if(!exact(f,old)||old.direction!=='outgoing'||!decisions.includes(old.decision)||old.decision==='accepted'&&old.action==='profile-request'&&old.profileCard!==f.profileCard)throw Error('Unexpected terminal proposal.');if(expiredRequest!==f.request)await sendResult(old);return;}
   if(!pending||pending.direction!=='outgoing'||!exact(f,pending))throw Error('Unexpected invitation response.');
   if(f.kind==='accept'&&pending.action==='profile-request')pending.profileCard=f.profileCard;await decide(pending,f.kind==='accept'?'accepted':'declined');
  }).catch(e=>{if(token===epoch)close('Link refused: '+e.message);});
 }
 function bind(channel){
  if(dc&&dc!==channel){channel.close();return;}dc=channel;
  const token=epoch;
  channel.onopen=()=>{if(token!==epoch)return;status(pin?'Verifying pinned peer key…':'Reviewing peer identity…');
   if(!pin){beginHello(token);return;}
   try{auth=createPinnedSession({room,ownId,peerId:friendId,role,transport:transport==='configured-webrtc'?'direct':transport,local:pin.local,peerProof:pin.peerProof,peerPublic:pin.peerPublic,send:raw=>channel.send(raw),owns:()=>epoch===token&&dc===channel&&channel.readyState==='open'});proofTimer=setTimeout(()=>{if(token===epoch&&!auth?.ready())close('Pinned key verification timed out. No unverified fallback.');},8000);
    pinStart=(async()=>{await verify(null);if(token===epoch)await auth.start();})().catch(e=>{if(token===epoch)close(e.message);});}catch(e){if(token===epoch)close(e.message);}
  };
  channel.onmessage=e=>receive(e.data,token);
  channel.onerror=()=>{if(token===epoch)close('Data channel error.');};
  channel.onclose=()=>{if(token===epoch)close('Peer disconnected.');};
 }
 function start(which,newRoom,config){
  close('Reset');transport=config.iceServers.length?'configured-webrtc':'direct';if(typeof RTCPeerConnection==='undefined')throw Error('This browser does not support WebRTC.');
  role=which;room=newRoom;abort=new AbortController();try{pc=new RTCPeerConnection(config);}catch(e){close('WebRTC configuration refused.');throw e;}const token=epoch;connectTimer=setTimeout(()=>{if(epoch===token&&!connected)close('Peer connection timed out. No direct route on this network; no data sent.');},60000);
  pc.oniceconnectionstatechange=()=>{if(token!==epoch)return;if(pc.iceConnectionState==='failed')close('ICE found no usable route; no transfer.');else if(['connected','completed'].includes(pc.iceConnectionState))beginRouteProbe();};
  pc.ondatachannel=e=>{if(token===epoch&&role==='answer'&&e.channel.label==='tama-invites-v4')bind(e.channel);else e.channel.close();};
  pc.onconnectionstatechange=()=>{if(token!==epoch)return;const s=pc.connectionState;
   if(s==='disconnected'){close('Peer disconnected. Reconnect explicitly.');}
   else if(s==='connected'){clearTimeout(disconnectTimer);markReady();}
   else if(s==='failed'||s==='closed')close('Peer unreachable; check local network or use supported signaling.');
  };
 }
 const signalJson=()=>{const sdp=pc.localDescription.sdp;if(!/^a=candidate:/m.test(sdp))throw Error('No local ICE candidates. WebRTC unavailable with these settings. Use an approved ICE server or a supported relay.');return JSON.stringify({v:1,room,desc:{type:pc.localDescription.type,sdp}});};
 const check=(token,owned)=>{if(token!==epoch||owned!==pc)throw Error('Link canceled.');};
 async function offer(options){const config=reviewedIceConfig(options),intent=epoch;await verify();if(intent!==epoch)throw Error('Link canceled.');start('offer',crypto.randomUUID(),config);const token=epoch,owned=pc,signal=abort.signal;
  try{bind(owned.createDataChannel('tama-invites-v4',{ordered:true}));const desc=await owned.createOffer();check(token,owned);await owned.setLocalDescription(desc);check(token,owned);await waitIce(owned,signal);check(token,owned);return signalJson();}
  catch(e){if(epoch===token)close(e.message);throw e;}
 }
 async function answer(text,options){const config=reviewedIceConfig(options),intent=epoch,x=parseSignal(text,'offer');await verify();if(intent!==epoch)throw Error('Link canceled.');start('answer',x.room,config);const token=epoch,owned=pc,signal=abort.signal;
  try{await owned.setRemoteDescription(x.desc);check(token,owned);const desc=await owned.createAnswer();check(token,owned);await owned.setLocalDescription(desc);check(token,owned);await waitIce(owned,signal);check(token,owned);return signalJson();}
  catch(e){if(epoch===token)close(e.message);throw e;}
 }
 async function finish(text){const token=epoch,owned=pc;if(role!=='offer'||!owned||owned.remoteDescription)throw Error('Start a new offer first.');const x=parseSignal(text,'answer',room);await verify();check(token,owned);await owned.setRemoteDescription(x.desc);check(token,owned);}
 async function relay(roomId=null,{mode='local',appBase=null,authorizeConnect=null,ownsConnect=()=>true}={}){
  const endpoint=relayEndpoint(mode,appBase,globalThis.location?.origin);
  const intent=epoch;await verify();if(intent!==epoch)throw Error('Link canceled.');if(roomId!==null&&!id(roomId))throw Error('Invalid local relay room code.');
  if(authorizeConnect&&(!await authorizeConnect()||intent!==epoch||!ownsConnect()))throw Error('Cached wake review expired or changed.');
  close('Reset');transport=mode==='secure'?'secure-relay':'relay';room=roomId??crypto.randomUUID();role=roomId?'answer':'offer';
  const token=epoch;const ownedRoom=room;const ws=new WebSocket(mode==='secure'?endpoint:endpoint+ownedRoom);
  let ready=false;
  const channel={label:'tama-invites-v4',get readyState(){return ready&&ws.readyState===1?'open':'connecting';},send(raw){if(!ready||ws.readyState!==1)throw Error('Local relay unavailable.');ws.send(raw);},close(){ws.close();},onopen:null,onmessage:null,onerror:null,onclose:null};
  bind(channel);
  ws.onopen=()=>{if(epoch!==token)return;try{if(mode==='secure')ws.send(JSON.stringify({v:1,kind:'join',room:ownedRoom}));status((mode==='secure'?'HTTPS':'Local')+' relay waiting for reviewed friend…');}catch{close('Relay join failed.');}};
  ws.onmessage=e=>{if(epoch!==token)return;if(e.data==='TAMA-RELAY-READY-V1'&&!ready){ready=true;channel.onopen?.();}else if(ready)channel.onmessage?.(e);else close('Relay protocol refused.');};
  ws.onerror=()=>{if(epoch===token)close(mode==='secure'?'HTTPS relay unavailable. This site must provide an approved private relay.':'Local relay unavailable. Run the optional local relay or use direct WebRTC.');};
  ws.onclose=()=>{if(epoch===token)channel.onclose?.();};
  connectTimer=setTimeout(()=>{if(epoch===token&&!connected)close('Relay room timed out.');},60000);
  return room;
 }
 async function invite(edition,action='playdate',itemId=null){if((action==='profile-request'?edition!==null:!EDITIONS.includes(edition))||!validAction(action,itemId)||pending)throw Error('Choose one compatible declared planet and close prior invitation.');const token=epoch,req=crypto.randomUUID();claimRequest(req);pending=newPending({request:req,edition,action,itemId,direction:'outgoing',sent:false});const prev=pending;expire();try{prev.sendPromise=send('invite',{request:req,edition,action,itemId},()=>pending===prev&&!expired(prev)).then(()=>{prev.sent=true;});await prev.sendPromise;if(pending===prev&&expired(prev))await expireCurrent(prev);else if(pending===prev)onInvite(publicInvite(pending));}catch(e){if(epoch===token){if(pending===prev){pending=null;clearTimeout(timer);}if(pin&&expired(prev))close('Invitation expired before signed send.');}throw e;}}
 async function respond(kind,edition=null,expectedRequest,profileCard=null){const prev=pending;if(!prev||!id(expectedRequest)||prev.request!==expectedRequest||!['accept','decline','counter','cancel'].includes(kind)||kind!=='cancel'&&prev.direction!=='incoming'||prev.proposal||prev.admitting)throw Error('No matching pending invite.');
  if(expired(prev)){await expireCurrent(prev);throw Error('Invitation expired.');}
  if(kind==='accept'&&edition!==prev.edition)throw Error('Select the exact reviewed edition.');
  if(prev.action==='profile-request'&&kind==='accept'){profileProjection(profileCard,ownId);prev.profileCard=profileCard;}else if(profileCard!==null)throw Error('Unexpected profile projection.');
  if(prev.direction==='outgoing'){await decide(prev,'canceled');return;}
  if(kind==='counter'){if(prev.action!=='playdate'||!EDITIONS.includes(edition))throw Error('Choose a counter planet.');const request=crypto.randomUUID();claimRequest(request);prev.proposal='counter';prev.nextId=request;prev.nextEdition=edition;onPending({request:prev.request,edition:prev.edition,action:prev.action,itemId:prev.itemId,status:'counter-sent'});
   try{await send('counter',{request,edition,parent:prev.request,action:prev.action,itemId:prev.itemId},()=>pending===prev&&!expired(prev));}catch(e){if(pending===prev)close('Counter was not confirmed.');throw e;}return;}
  const proposal=kind==='accept'?'accept':'decline';
  prev.proposal=proposal;onPending({request:prev.request,edition:prev.edition,action:prev.action,itemId:prev.itemId,status:proposal+'-sent'});
  try{await send(proposal,{...resultPayload(prev),profileCard:proposal==='accept'&&prev.action==='profile-request'?prev.profileCard:null},()=>pending===prev&&!expired(prev));}
  catch(e){if(pending===prev)close('Response was not confirmed.');throw e;}
 }
 return {offer,answer,finish,relay,invite,respond,close};
}
