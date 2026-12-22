import {drawerInviteFriend} from './friends-drawer.mjs?v=1';
import {snapshotWake,wakeReviewCurrent,verifyWakeReview} from './wake-reconnect.mjs';
import {parseParadisePickerNonce,verifyParadisePickerOffer} from './paradise-picker-context.mjs';
import {createProfileReviewWindow} from './profile-review-window.mjs';
import {loadIdentityKey,identityFingerprint} from './identity-key-store.mjs';
import {verifiedPublic} from './peer-proof.mjs';
import {readPlay,topPlayed,adultPlayAllowed} from './play-observer.mjs';
import {noteSeen} from './presence.mjs';
import {localSocial,cardJson,cardV2Json} from './profile-store.mjs';
import {createInvitePeer,EDITIONS,GIFT_ITEMS,profileProjection} from './peer-link.mjs';
import {notificationText,enabled,enableNotificationsFromGesture,disableNotifications,inviteDeadlineOpen,putIncoming,getIncoming,finishIncoming,notifyIncoming} from './invite-notifications.mjs';
const $=id=>document.getElementById(id), permitted=adultPlayAllowed;
let publishPickerReceipt=null;
let peer,activeFriend,ownId,activePinFingerprint=null,activeOwnFingerprint=null,currentInvite,policyChannel,reachable=false,busy=false,reviewGeneration=0,incomingReady=false,profileStage=null,profileStageEpoch=0,profileStageTimer=null,projectionApproval=null;
function selectedEdition(){const edition=$('planet').value;if(!EDITIONS.includes(edition))throw Error('Select your declared Paradise edition first.');return edition;}
function syncInviteButtons(){
 const chosen=$('planet').value,action=$('requestKind').value,item=$('giftItem').value,valid=action==='profile-request'||EDITIONS.includes(chosen),validAction=action==='playdate'||action==='profile-request'||action==='gift-request'&&Object.hasOwn(GIFT_ITEMS,item);
 $('planetChooser').hidden=action==='profile-request'&&(!currentInvite||currentInvite.action==='profile-request');$('giftChooser').hidden=action!=='gift-request';
 const reviewingProfile=currentInvite?.direction==='incoming'&&currentInvite.action==='profile-request';$('profileShare').hidden=!reviewingProfile;
 $('sendInvite').disabled=!reachable||!valid||!validAction||Boolean(currentInvite)||Boolean(profileStage);
 const ready=currentInvite?.direction==='incoming'&&incomingReady&&!currentInvite.awaitingResult&&inviteDeadlineOpen(currentInvite);
 $('acceptInvite').disabled=!ready||!reviewingProfile&&(!EDITIONS.includes(chosen)||currentInvite?.edition!==chosen);$('acceptInvite').textContent=reviewingProfile?'Share selected profile text':'Accept invite';
 $('counterInvite').disabled=!ready||!EDITIONS.includes(chosen)||currentInvite?.action!=='playdate';$('declineInvite').disabled=!ready;$('cancelInvite').disabled=currentInvite?.direction==='incoming'&&(!incomingReady||currentInvite.awaitingResult);
}
function clearProfileStage(){clearTimeout(profileStageTimer);profileStageTimer=null;profileStage=null;profileStageEpoch++;$('profilePreview').hidden=true;$('profilePreviewText').textContent='';syncInviteButtons();}

const enabledFor=(friend,action)=>Boolean(friend&&(action==='playdate'?friend.playdates===true:action==='gift-request'?friend.gifts===true:action==='profile-request'?friend.profileVisible===true:friend.playdates===true||friend.gifts===true||friend.profileVisible===true));
function pstatus(t){$('peerStatus').textContent=t;}
let pickerEpoch=0,wakeEpoch=0,wakeReview=null,wakePending=null,wakeTimer=null;
const wakeChecks={readRow:getIncoming,readState:localSocial,readFingerprint:identityFingerprint};
function clearWake(reason=null){wakeEpoch++;wakeReview=null;clearTimeout(wakeTimer);wakeTimer=null;$('wakeReviewPanel').hidden=true;$('wakeRoute').value='';$('connectWake').disabled=true;if(reason)$('inbox').textContent=reason;}
function cancelWake(reason){const connecting=wakePending!==null;wakePending=null;clearWake(reason);if(connecting)disconnect(reason);}
function wakeFieldsMatch(v,route){return $('peerFriend').value===v.friendId&&$('planet').value===v.edition&&$('requestKind').value==='playdate'&&$('relayMode').value===route&&$('reviewPeer').checked;}
function renderWake(v,friend){wakeReview=v;$('wakeReviewText').textContent='Reconnect to '+friend.username+'#'+friend.tag+' · '+v.edition+' · room '+v.room+'. Pinned identity; cached request only.';$('wakeReviewPanel').hidden=false;wakeTimer=setTimeout(()=>{if(wakeReview===v)cancelWake('Cached wake expired. Ask your friend for a fresh live invite.');},Math.max(0,Math.min(v.expires-Date.now(),v.monoDeadline-performance.now())));}
async function reconnectWake(){
 const held=wakeReview,route=$('wakeRoute').value,epoch=wakeEpoch;if(busy||!permitted()||!held||!['local','secure'].includes(route))return;
 busy=true;let reviewedGen=reviewGeneration;$('connectWake').disabled=true;const reviewCurrent=()=>permitted()&&reviewGeneration===reviewedGen&&wakeEpoch===epoch&&wakeReview===held&&$('wakeRoute').value===route&&wakeReviewCurrent(held);
 try{
  if(!await verifyWakeReview(held,{...wakeChecks,owns:reviewCurrent})||!reviewCurrent())throw Error('Cached wake review expired or changed.');
  // Explicit user action authorizes replacing only the existing social link;
  // this does not launch a guest or accept any incoming request.
  disconnect('Reviewing cached wake connection…');reviewedGen=reviewGeneration;if(!reviewCurrent())throw Error('Cached wake review changed.');
  wakePending=held;$('matchingFriends').checked=false;await loadFriends();if(!reviewCurrent()||wakePending!==held||![...$('peerFriend').options].some(o=>o.value===held.friendId))throw Error('Cached wake friend changed.');
  $('peerFriend').value=held.friendId;$('planet').value=held.edition;$('requestKind').value='playdate';$('relayMode').value=route;$('reviewPeer').checked=true;syncInviteButtons();
  const gen=reviewGeneration,owns=()=>reviewCurrent()&&wakePending===held&&gen===reviewGeneration&&wakeFieldsMatch(held,route);
  if(!await verifyWakeReview(held,{...wakeChecks,owns})||!owns())throw Error('Cached wake review expired or changed.');
  const target=await getPeer();if(!owns()||target!==peer)throw Error('Cached wake connection changed.');
  const exact=()=>owns()&&target===peer;
  const code=await target.relay(held.room,{mode:route,appBase:new URL('../',location.href).href,authorizeConnect:()=>verifyWakeReview(held,{...wakeChecks,owns:exact}),ownsConnect:exact});
  if(!exact())throw Error('Cached wake review expired or changed.');
  wakePending=null;clearWake('Reconnecting to the reviewed friend. Wait for a new live invitation; no game change.');$('relayCode').textContent=code;
 }catch(e){if(wakeReview===held||wakePending===held)cancelWake(e.message);}finally{busy=false;if(wakeReview===held)$('connectWake').disabled=!['local','secure'].includes($('wakeRoute').value);}
}
function declaredMatch(friend,edition){return EDITIONS.includes(edition)&&Array.isArray(friend.top)&&friend.top.some(r=>r.model==='paradise'&&r.edition===edition);}
async function loadFriends(){
 if(!permitted())return;const epoch=++pickerEpoch,data=await localSocial();if(!permitted()||epoch!==pickerEpoch)return;
 const choice=$('peerFriend'),chosen=choice.value,edition=$('planet').value,filter=$('matchingFriends').checked&&EDITIONS.includes(edition);
 const list=Object.values(data.friends).sort((a,b)=>a.username.localeCompare(b.username));let count=0;
 choice.replaceChildren(new Option('Select an imported friend',''));
 for(const f of list){
  const match=declaredMatch(f,edition),selectedLive=reachable&&activeFriend===f.id;
  if(filter&&!match&&!selectedLive)continue;count++;
  const history=match?' · shared matching Paradise history':f.top?.some(r=>r.model==='paradise')?(EDITIONS.includes(edition)?' · shared other Paradise edition':' · shared Paradise history; choose planet'):' · Paradise history unconfirmed';
  const can=f.playdates||f.gifts||f.profileVisible?' · '+[f.playdates?'playdates':null,f.gifts?'gift requests':null,f.profileVisible?'profile updates':null].filter(Boolean).join(', '):' · enable requests in Friends';
  choice.append(new Option(f.username+'#'+f.tag+can+history+(selectedLive?' · reachable now':' · cached card'),f.id));
 }
 if([...choice.options].some(o=>o.value===chosen))choice.value=chosen;
 else if(chosen){choice.value='';if(peer||busy)disconnect('Friend selection changed. Review the new connection.');$('reviewPeer').checked=false;}
 $('matchingFriendStatus').textContent=filter?count+' friend(s) shown; shared history is not confirmed live edition compatibility.':count+' imported friend(s). Shared play history is optional and self-reported.';
}
async function openInbox(id,owns=permitted){
 if(!owns())return;cancelWake(null);const epoch=wakeEpoch,owned=()=>owns()&&epoch===wakeEpoch;const v=await getIncoming(id);if(!owned())return;
 if(v?.wakeOnly===true){const review=snapshotWake(v);const valid=review&&await verifyWakeReview(review,{...wakeChecks,owns:owned});if(!owned())return;
  const state=valid?await localSocial():null;if(!owned())return;const friend=state?.friends[review?.friendId];
  if(valid&&friend&&state.revision===review.policyRevision&&wakeReviewCurrent(review)){ $('inbox').textContent='Friend requests a connection for '+v.edition+'. Cached wake only: review room '+v.room+'. No game change.';renderWake(review,friend);}
  else $('inbox').textContent='This cached wake is no longer authorized. Ask for a fresh live invite.';
  $('inbox').scrollIntoView({block:'start'});return;}

 const live=Boolean(v&&reachable&&incomingReady&&currentInvite?.direction==='incoming'&&currentInvite.request===id&&currentInvite.room===v.room&&currentInvite.friendId===v.friendId&&!currentInvite.awaitingResult&&inviteDeadlineOpen(currentInvite));
 $('inbox').textContent=v?'Pending '+(v.action==='profile-request'?'profile update request':v.edition+(v.action==='gift-request'?' gift request':' playdate invite'))+(live?'. Review this live request below; no game changes were made.':'. Cached inbox only. Reconnect if the peer link ended; no game changes were made.'):'This invite is no longer pending.';
 // An old or passive inbox click must not target another live request.
 $(live?'incomingPanel':'inbox').scrollIntoView({block:'start'});
}
function redrawInvite(v,ready=false){currentInvite=v;incomingReady=ready;if(v?.direction==='incoming'&&v.action==='profile-request'){$('peerShareBio').checked=false;$('peerShareTop').checked=false;}$('incomingPanel').hidden=!v;syncInviteButtons();
 if(!v)return;
 $('incomingText').textContent=(v.direction==='incoming'?'Incoming ':'Outgoing ')+(v.action==='profile-request'?'profile update request · explicit text sharing only':v.edition+(v.action==='gift-request'?' gift request: '+GIFT_ITEMS[v.itemId]+' · no item will be sent':' playdate invitation')+' · declared edition only');
 for(const id of ['acceptInvite','declineInvite','counterInvite'])$(id).hidden=v.direction!=='incoming';
 $('cancelInvite').hidden=false;
}
async function getPeer({existingOnly=false}={}){
 if(!permitted()||!$('reviewPeer').checked)throw Error('Select and explicitly review the friend code.');
 const gen=reviewGeneration,id=$('peerFriend').value;const d=await localSocial();if(gen!==reviewGeneration||id!==$('peerFriend').value||!$('reviewPeer').checked||!permitted())throw Error('Friend review changed.');if(!d.profile||!enabledFor(d.friends[id],null))throw Error('Create a profile and enable a request type for the selected friend.');
 const expectedPin=d.friends[id].proof?.fingerprint??null;if(peer&&activeFriend===id&&ownId===d.profile.id&&activePinFingerprint===expectedPin)return peer;
 if(existingOnly)throw Error('Reviewed connection changed. Reconnect explicitly.');
 peer?.close();let pin=null;
 if(expectedPin){const owns=()=>gen===reviewGeneration&&id===$('peerFriend').value&&$('reviewPeer').checked&&permitted();
  const local=await loadIdentityKey(d.profile.id,owns);if(!local)throw Error('This friend is pinned. Create and exchange your own pinned key card before connecting; no unverified fallback.');
  const peerProof=d.friends[id].proof,peerPublic=await verifiedPublic(peerProof);const latest=await localSocial({owns});
  if(!owns()||latest.profile?.id!==d.profile.id||latest.friends[id]?.proof?.fingerprint!==expectedPin||!enabledFor(latest.friends[id],null)||latest.blocked[id])throw Error('Pinned friend changed. Review again.');
  pin={local,peerProof,peerPublic};
 }
 activeFriend=id;ownId=d.profile.id;activePinFingerprint=expectedPin;activeOwnFingerprint=pin?.local.proof.fingerprint??null;
 const reviewedOwn=ownId,reviewedFriend=activeFriend,reviewedGen=reviewGeneration;const still=()=>permitted()&&reviewGeneration===reviewedGen&&ownId===reviewedOwn&&activeFriend===reviewedFriend&&$('reviewPeer').checked;
 const allowed=async(action=null)=>{if(!still()||action==='profile-request'&&projectionApproval&&!projectionApproval.owns())return false;const s=await localSocial();if(!still()||s.profile?.id!==reviewedOwn||!enabledFor(s.friends[reviewedFriend],action)||s.blocked[reviewedFriend]||(s.friends[reviewedFriend]?.proof?.fingerprint??null)!==expectedPin)return false;
  if(pin&&await identityFingerprint(reviewedOwn,still)!==pin.local.proof.fingerprint)return false;
  return still()&&(!projectionApproval||action!=='profile-request'||s.revision===projectionApproval.revision&&projectionApproval.owns());};
 peer=createInvitePeer({ownId,friendId:id,pin,allow:allowed,onStatus:s=>{if(!still())return;pstatus(s.state);if(s.room===null&&s.state!=='Reset')clearSignalArtifacts();const wasReachable=reachable;reachable=s.reachable;if(wasReachable!==reachable)void loadFriends().catch(()=>{});window.dispatchEvent(new CustomEvent('tama-social-reach',{detail:{id:reviewedFriend,reachable,transport:s.transport,route:s.route,keyVerified:s.keyVerified}}));if(reachable)void noteSeen(reviewedFriend,s.transport,()=>still()&&reachable).then(wrote=>{if(wrote&&still()&&reachable)window.dispatchEvent(new Event('tama-social-seen'));}).catch(()=>{});syncInviteButtons();if(!reachable){clearProfileStage();}if(!reachable&&currentInvite){void finishIncoming(currentInvite.request,'disconnected',currentInvite).catch(()=>{});redrawInvite(null);}},
  onInvite:v=>{if(!still())return;clearProfileStage();redrawInvite(v);if(v.direction==='incoming'){
   const owns=()=>still()&&reachable&&currentInvite===v&&inviteDeadlineOpen(v);
   void (async()=>{if(!await allowed(v.action)||!owns())throw Error('Friend permission changed.');const admission=await localSocial();if(!owns()||admission.profile?.id!==reviewedOwn||admission.blocked[reviewedFriend]||!enabledFor(admission.friends[reviewedFriend],v.action)||(admission.friends[reviewedFriend]?.proof?.fingerprint??null)!==expectedPin)throw Error('Friend policy changed before inbox admission.');await putIncoming(v,owns,{ownerId:reviewedOwn,friendFingerprint:expectedPin,ownerFingerprint:pin?.local.proof.fingerprint??null,policyRevision:admission.revision});if(!await allowed(v.action)||!owns()){if(owns())disconnect('Friend permission changed.');return;}incomingReady=true;syncInviteButtons();await openInbox(v.request,owns);try{if(v.action!=='profile-request')await notifyIncoming(v.request,id=>openInbox(id,owns),owns,async()=>await allowed(v.action)&&(await localSocial()).revision===admission.revision);}catch{/* In-app fallback always remains. */}})().catch(e=>{if(!owns())return;redrawInvite(null);peer?.close('Invite refused: duplicate or inbox unavailable.');$('inbox').textContent='Invite refused: '+e.message;});
  }},
  onPending:r=>{if(!still()||currentInvite?.request!==r.request)return;currentInvite.awaitingResult=true;syncInviteButtons();$('incomingText').textContent=(r.action==='gift-request'?'Gift request':r.action==='profile-request'?'Profile update':'Playdate')+' response awaiting requester confirmation.';},
  onReceipt:r=>{if(!still())return;const v=currentInvite;if(v?.request===r.request&&v.direction==='incoming')void finishIncoming(r.request,r.status,v).catch(()=>{});$('receipt').textContent=(r.action==='gift-request'?'Gift request ':r.action==='profile-request'?'Profile update ':'Invite ')+r.status+' · no guest transfer or save change.';if(!v||v.request===r.request)redrawInvite(null);
   // Only a live pinned accepted playdate in its reviewed edition can send
   // an advisory to the launcher that opened this picker. No guest API exists here.
   if(pin&&reachable&&r.action==='playdate'&&r.status==='accepted'&&r.edition===$('planet').value&&publishPickerReceipt){
    const publish=publishPickerReceipt;
    void allowed('playdate').then(ok=>{if(ok&&still()&&reachable&&r.edition===$('planet').value&&publishPickerReceipt===publish){if(publish(r.edition))publishPickerReceipt=null;}}).catch(()=>{});
   }
   if(r.action==='profile-request'&&r.direction==='outgoing'&&r.status==='accepted'&&r.profileCard){
    const epoch=++profileStageEpoch,reviewWindow=createProfileReviewWindow();
    void (async()=>{const card=profileProjection(r.profileCard,reviewedFriend),state=await localSocial();if(epoch!==profileStageEpoch||!still()||!reachable||!reviewWindow.open()||!enabledFor(state.friends[reviewedFriend],'profile-request')||state.blocked[reviewedFriend])return;
     const stage={card,text:r.profileCard,id:reviewedFriend,seen:state.revision,reviewWindow};profileStage=stage;profileStageTimer=setTimeout(()=>{if(profileStage===stage){clearProfileStage();$('receipt').textContent='Profile review expired; request a fresh update.';}},reviewWindow.remaining());syncInviteButtons();$('profilePreviewText').textContent=card.username+'#'+card.tag+(card.bio?' · '+card.bio:' · no bio shared')+(card.top?.length?' · '+card.top.map(x=>x.model+' '+x.edition+' '+x.minutes+' min').join(', '):' · no Top 3 shared');$('profilePreview').hidden=false;
     $('applyProfileUpdate').onclick=async()=>{const current=()=>profileStage===stage&&epoch===profileStageEpoch&&still()&&reachable;const owns=()=>current()&&reviewWindow.open();try{if(!owns())throw Error('Profile review expired; request a fresh update.');await localSocial({op:{kind:'refresh-friend',id:stage.id,text:stage.text},seen:stage.seen,owns});if(!owns())return;window.dispatchEvent(new Event('tama-social-profile-refreshed'));clearProfileStage();$('receipt').textContent='Reviewed cached profile updated locally; no game transfer.';}catch(e){if(current()){$('receipt').textContent=reviewWindow.open()?e.message:'Profile review expired; request a fresh update.';clearProfileStage();}}};
    })().catch(e=>{if(epoch===profileStageEpoch&&still()){$('receipt').textContent=e.message;clearProfileStage();}});
   }
  }
 });
 return peer;
}
async function act(fn){if(busy||!permitted())return;busy=true;const gen=reviewGeneration;try{await fn(()=>gen===reviewGeneration);}catch(e){if(gen===reviewGeneration)pstatus(e.message);}finally{busy=false;}}
function clearIceCredentials(){for(const id of ['iceUsername','iceCredential'])if($(id))$(id).value='';}
function clearSignalArtifacts(){for(const id of ['signalOut','signalIn','relayIn'])if($(id))$(id).value='';if($('relayCode'))$('relayCode').textContent='';}
function disconnect(reason){clearIceCredentials();clearSignalArtifacts();if($('iceEnabled'))$('iceEnabled').checked=false;const old=activeFriend;projectionApproval=null;clearProfileStage();reviewGeneration++;peer?.close(reason);peer=null;reachable=false;activePinFingerprint=null;activeOwnFingerprint=null;if(old)window.dispatchEvent(new CustomEvent('tama-social-reach',{detail:{id:old,reachable:false}}));$('sendInvite').disabled=true;if(currentInvite)void finishIncoming(currentInvite.request,'disconnected',currentInvite).catch(()=>{});redrawInvite(null);pstatus(reason);}
async function checkActivePolicy(){
 const checkedPeer=peer,gen=reviewGeneration,id=activeFriend,own=ownId;if(!checkedPeer)return;
 const still=()=>peer===checkedPeer&&reviewGeneration===gen&&activeFriend===id&&ownId===own;
 if(!permitted()){if(still())disconnect('Adult mode or friend review changed.');return;}
 try{const s=await localSocial();const ownFingerprint=activePinFingerprint?await identityFingerprint(own,still):null;if(still()&&(!permitted()||s.profile?.id!==own||!enabledFor(s.friends[id],currentInvite?.action??(profileStage?'profile-request':null))||s.blocked[id]||(s.friends[id]?.proof?.fingerprint??null)!==activePinFingerprint||ownFingerprint!==activeOwnFingerprint))disconnect('Friend request permission revoked or pinned key changed.');}
 catch{if(still())disconnect('Friend policy unavailable; link closed.');}
}
function refreshPeerPolicy(){if(wakeReview||wakePending)cancelWake('Friend policy changed. Ask for a fresh wake.');void checkActivePolicy().finally(()=>loadFriends().catch(()=>{}));}
function openPolicyChannel(){if(policyChannel||typeof BroadcastChannel!=='function')return;try{policyChannel=new BroadcastChannel('tama-social-policy-v1');policyChannel.onmessage=e=>{if(e.data==='changed')refreshPeerPolicy();};}catch{}}
if(permitted()){
 openPolicyChannel();window.addEventListener('tama-social-policy-changed',refreshPeerPolicy);
 window.addEventListener('storage',e=>{if(e.key==='tama-all:kids-lock:v1'||e.key===null){if(wakeReview||wakePending)cancelWake('Workspace access changed.');void checkActivePolicy();}});
 window.addEventListener('pageshow',()=>{openPolicyChannel();void checkActivePolicy();});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void checkActivePolicy();});
 if(isSecureContext&&'serviceWorker' in navigator)void navigator.serviceWorker.register('../sw.js').catch(()=>{});
 const drawerFriend=drawerInviteFriend(location.hash);
 if(location.hash.startsWith('#friend='))history.replaceState(null,'',location.pathname+location.search);
 void loadFriends().then(()=>{
   if(!drawerFriend||!permitted())return;
   const choice=$('peerFriend');
   if(!choice.value&&[...choice.options].some(o=>o.value===drawerFriend)){
     choice.value=drawerFriend;$('reviewPeer').checked=false;$('peerPanel').scrollIntoView({block:'start'});
     pstatus('Friend selected. Review the connection and choose your planet before sending an invitation.');
   }else if(!choice.value)pstatus('That friend is no longer available. Add or review their card first.');
 }).catch(e=>pstatus(e.message));
 $('wakeRoute').onchange=()=>{if(wakePending)cancelWake('Relay route changed. Ask for a fresh wake.');else $('connectWake').disabled=!wakeReview||!['local','secure'].includes($('wakeRoute').value);};$('connectWake').onclick=()=>void reconnectWake();$('dismissWake').onclick=()=>cancelWake('Cached wake dismissed. No game change.');
 for(const id of ['peerFriend','reviewPeer','relayMode','planet','requestKind'])$(id).addEventListener('change',()=>{if(wakePending)cancelWake('Connection choices changed. Ask for a fresh wake.');});
 $('peerFriend').onfocus=()=>void loadFriends();$('peerFriend').onchange=()=>{disconnect('Friend changed');$('reviewPeer').checked=false;$('signalIn').value='';$('signalOut').value='';};
 $('reviewPeer').onchange=()=>{if(!$('reviewPeer').checked){disconnect('Review withdrawn.');}};
 const iceOptions=()=>({enabled:$('iceEnabled').checked,url:$('iceUrl').value,username:$('iceUsername').value,credential:$('iceCredential').value});
 for(const id of ['iceEnabled','iceUrl','iceUsername','iceCredential'])$(id).addEventListener('input',()=>{
  if(id==='iceUrl'||id==='iceEnabled'&&!$('iceEnabled').checked)clearIceCredentials();
  if(peer||busy){disconnect('ICE settings changed. Review the friend again for a new connection.');$('reviewPeer').checked=false;$('signalOut').value='';$('signalIn').value='';}
 });
 const ownsIce=opts=>Object.entries(iceOptions()).every(([key,value])=>opts[key]===value);
 $('makeOffer').onclick=()=>act(async(still)=>{const opts=iceOptions(),p=await getPeer();if(!still()||!ownsIce(opts))return;const task=p.offer(opts);clearIceCredentials();const out=await task;if(still()){$('signalOut').value=out;pstatus('Offer ready. Privately send it to this friend.');}});
 $('answerOffer').onclick=()=>act(async(still)=>{const input=$('signalIn').value,opts=iceOptions(),p=await getPeer();if(!still()||!ownsIce(opts))return;const task=p.answer(input,opts);clearIceCredentials();const out=await task;if(still()){$('signalOut').value=out;pstatus('Answer ready. Privately send it to the offering friend.');}});
 $('finishAnswer').onclick=()=>act(async(still)=>{const input=$('signalIn').value;await (await getPeer()).finish(input);if(still()&&!reachable)pstatus('Checking connection…');});
 $('closePeer').onclick=()=>{cancelWake(null);disconnect('Disconnected');$('signalOut').value='';$('signalIn').value='';$('relayCode').textContent='';clearIceCredentials();$('iceEnabled').checked=false;};
 const relayOptions=()=>({mode:$('relayMode').value,appBase:new URL('../',location.href).href});
 $('makeRelay').onclick=()=>act(async(still)=>{const opts=relayOptions(),code=await (await getPeer()).relay(null,opts);if(still())$('relayCode').textContent=code;});
 $('joinRelay').onclick=()=>act(async(still)=>{const input=$('relayIn').value.trim(),opts=relayOptions(),code=await (await getPeer()).relay(input,opts);if(still())$('relayCode').textContent=code;});
 $('relayMode').onchange=()=>{disconnect('Relay mode changed; review again.');$('reviewPeer').checked=false;$('relayCode').textContent='';};
 $('sendInvite').onclick=()=>act(async(still)=>{const action=$('requestKind').value,edition=action==='profile-request'?null:selectedEdition(),itemId=action==='gift-request'?$('giftItem').value:null,target=peer;if(!reachable||!target||currentInvite)throw Error('Peer not reachable or invitation pending.');const checked=await getPeer({existingOnly:true});if(!still()||checked!==target||peer!==target||!reachable||currentInvite||edition!==null&&$('planet').value!==edition||$('requestKind').value!==action||action==='gift-request'&&$('giftItem').value!==itemId)throw Error('Connection or request changed. Review again.');await target.invite(edition,action,itemId);});
 for(const [id,kind] of [['acceptInvite','accept'],['declineInvite','decline'],['counterInvite','counter'],['cancelInvite','cancel']])$(id).onclick=()=>act(async(still)=>{
  const reviewed=currentInvite,target=peer;if(!reachable||!reviewed||!target)throw Error('Peer link ended.');
  if(reviewed.direction==='incoming'&&(!incomingReady||reviewed.awaitingResult||!inviteDeadlineOpen(reviewed)))throw Error('Wait for the current incoming invite review; expired invitations must be re-sent.');
  const profile=reviewed.action==='profile-request'&&kind==='accept',edition=reviewed.action==='profile-request'?null:kind==='accept'||kind==='counter'?selectedEdition():null;
  const includeBio=profile&&$('peerShareBio').checked,includeTop=profile&&$('peerShareTop').checked;
  if(kind==='accept'&&reviewed.edition!==edition)throw Error('Choose a matching declared edition or counter-invite.');
  const owns=()=>still()&&peer===target&&reachable&&currentInvite===reviewed&&inviteDeadlineOpen(reviewed)&&!(reviewed.direction==='incoming'&&(!incomingReady||reviewed.awaitingResult))&&(edition===null||$('planet').value===edition)&&(!profile||$('peerShareBio').checked===includeBio&&$('peerShareTop').checked===includeTop);
  let card=null,revision=null;
  if(profile){const state=await localSocial({owns});if(!owns()||!state.profile||!enabledFor(state.friends[activeFriend],'profile-request'))throw Error('Profile sharing permission changed.');revision=state.revision;
   const top=includeTop?topPlayed(await readPlay()).map(r=>({model:r.model,edition:r.edition.slice(0,48),minutes:Math.min(5256000,Math.floor(r.ms/60000))})):null;
   if(!owns())throw Error('Profile sharing choices changed. Review again.');card=includeTop?cardV2Json(state.profile,{shareBio:includeBio,avatar:null,top}):cardJson(state.profile,{shareBio:includeBio});
  }
  if(reviewed.direction==='incoming'&&kind!=='cancel'){const durable=await getIncoming(reviewed.request);if(!owns()||!durable||durable.room!==reviewed.room||durable.friendId!==reviewed.friendId)throw Error('Durable invitation expired or changed. Ask your friend to send a new one.');}
  const checked=await getPeer({existingOnly:true});if(checked!==target||!owns())throw Error('Invitation changed. Review again.');if(profile){const latest=await localSocial({owns});if(latest.revision!==revision||!owns()||!enabledFor(latest.friends[activeFriend],'profile-request'))throw Error('Profile changed. Review again.');const approval={revision,owns:()=>still()&&peer===target&&reachable&&currentInvite===reviewed&&permitted()&&$('peerShareBio').checked===includeBio&&$('peerShareTop').checked===includeTop};projectionApproval=approval;try{await target.respond(kind,edition,reviewed.request,card);}finally{if(projectionApproval===approval)projectionApproval=null;}}else await target.respond(kind,edition,reviewed.request,card);
 });$('discardProfileUpdate').onclick=clearProfileStage;
 $('notificationStatus').textContent=notificationText();
 let notificationEpoch=0;
 $('enableInviteNotifications').onclick=()=>{const epoch=++notificationEpoch,owns=()=>epoch===notificationEpoch&&permitted(),req=enableNotificationsFromGesture(owns);void req.then(()=>{if(owns())$('notificationStatus').textContent=notificationText();},e=>{if(owns())$('notificationStatus').textContent=e.message;});};
 $('disableInviteNotifications').onclick=()=>{const epoch=++notificationEpoch;$('notificationStatus').textContent='Disabling invite notifications…';void disableNotifications().then(ok=>{if(epoch===notificationEpoch&&permitted())$('notificationStatus').textContent=ok?'Invite notifications disabled; the in-app inbox remains.':'Local notifications disabled; durable click revocation could not be confirmed. The in-app inbox remains.';});};
 const invite=new URLSearchParams(location.search).get('invite');if(invite)void openInbox(invite);
 $('planet').onchange=()=>{syncInviteButtons();void loadFriends().catch(()=>{});};$('matchingFriends').onchange=()=>void loadFriends().catch(()=>{});$('requestKind').onchange=syncInviteButtons;$('giftItem').onchange=syncInviteButtons;syncInviteButtons();
 const params=new URLSearchParams(location.search);
 if(params.get('playdate')==='1'&&params.get('model')==='paradise'){
   const banner=$('loadedEdition'),controller=new AbortController();
   banner.hidden=false;banner.textContent='No live Paradise workspace confirmed; invitations only. Select your declared planet. Invitations do not establish a native connection.';
   const nonce=parseParadisePickerNonce(location.hash);
   // Remove only the readiness nonce, never persist or reuse it.
   if(location.hash.startsWith('#paradise-ready='))history.replaceState(null,'',location.pathname+location.search);
   if(nonce){
    const cancel=()=>controller.abort();
    window.addEventListener('pagehide',cancel,{once:true});
    const storage=event=>{if(event.key==='tama-all:kids-lock:v1'){let denied=false;try{denied=event.newValue!==null&&JSON.parse(event.newValue)?.active!==false;}catch{denied=true;}if(denied)cancel();}};
    window.addEventListener('storage',storage);
    let reviewMode='running';
    void verifyParadisePickerOffer(nonce,{owns:permitted,signal:controller.signal,onConfirmed:(publish,mode)=>{publishPickerReceipt=publish;reviewMode=mode;}}).then(ok=>{
      if(ok&&permitted()&&!controller.signal.aborted)banner.textContent=(reviewMode==='paused'?'A paused Paradise workspace was confirmed when this picker opened. Invitations never resume your game; use the game’s Resume button. ':'A running Paradise workspace was confirmed when this picker opened. ')+'This build cannot verify the loaded edition; select the planet shown in your game. Invitations do not establish a native connection.';
    }).finally(()=>{window.removeEventListener('pagehide',cancel);window.removeEventListener('storage',storage);});
   }
   $('peerPanel').scrollIntoView({block:'start'});
 }
 navigator.serviceWorker?.addEventListener('message',e=>{const d=e.data;if(e.source===navigator.serviceWorker.controller&&d?.v===1&&d.kind==='tama-invite')void openInbox(d.id);});
 window.addEventListener('pagehide',()=>{cancelWake(null);policyChannel?.close();policyChannel=null;disconnect('Page closed');clearIceCredentials();$('iceEnabled').checked=false;});
 window.addEventListener('focus',()=>{void checkActivePolicy();void loadFriends().catch(()=>{});});
}
