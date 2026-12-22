import {friendInput,sharePreviewData} from './social-shell.mjs?v=1';
import {createIdentityKey,loadIdentityKey,forgetIdentityKey,identityFingerprint} from './identity-key-store.mjs';
import {verifiedPublic} from './peer-proof.mjs';
import {makeFriendShareLink,drawFriendQr} from './profile-qr.mjs';
import {readSeen} from './presence.mjs';
import {readPlay,topPlayed,autoCaptureEnabled,setAutoCapture} from './play-observer.mjs';
import {normalizeMedia,readMedia,writeMedia,readCaptureGallery,readShowcaseCaptures,pinCapture,clearCaptureGallery,shareAvatarThumbnail,sanitizeSharedAvatar,shareShowcaseThumbnails,sanitizeShowcaseThumbnail} from './profile-media.mjs';
import {localSocial,parseCard,parseFriendLink,cardJson,cardV2Json,cardV3Json,cardV4Json,parseBackup,backupJson} from './profile-store.mjs';
const $=id=>document.getElementById(id);
const modelName={paradise:'Paradise',idl:'iD L',fouru:'4U',on:'Meets / On',ps:"P’s",id:'iD',fouruplus:'4U+',pluscolor:'Plus Color',p1:'Original P1',p2:'P2 / Gen 2',tamago:'Tama-Go',friends:'Friends',smart:'Smart',pix:'Pix',pixparty:'Pix Party',mylab:'My Lab'};
const live=new Map();let seen={},myTopModels=new Set();
let formProfile=null,formRevision=null,policyEpoch=0;
let state,review=null,restoreReview=null, busy=false,cardEpoch=0,reviewEpoch=0,backupEpoch=0,routeGeneration=0,pageClosed=false,ownKey=null,keyEpoch=0;
function renderSharePreview(){
 const own=permitted()?state?.profile:null;
 const model=sharePreviewData(own,{shareBio:$('shareBio').checked,avatar:$('shareAvatar').checked,top:$('shareTop').checked,showcase:$('shareShowcase').checked,card:$('cardOut').value,link:$('linkOut').value},parseCard,parseFriendLink);
 $('profileChipLabel').textContent=own?own.username+'#'+own.tag:'My profile';$('profileChipAvatar').textContent=own?.username?.slice(0,1).toUpperCase()||'?';
 $('sharePreviewName').textContent=model.name||'Create your profile';$('sharePreviewMode').textContent=model.mode;
 const av=$('sharePreviewAvatar');av.replaceChildren();av.textContent=own?.username?.slice(0,1).toUpperCase()||'?';
 if(model.avatar){const image=document.createElement('img');image.src=model.avatar;image.alt='Shared avatar preview';av.append(image);}
 $('sharePreviewBio').textContent=model.bio;$('sharePreviewBio').hidden=!model.bio;
 const host=$('sharePreviewTop');host.replaceChildren();
 for(const row of model.top){const item=document.createElement('div');item.className='social-preview-tama';const label=p((modelName[row.model]||row.model)+' · '+row.edition+' · '+row.minutes+' min');item.append(label);const shot=model.showcase.find(x=>x.model===row.model&&x.edition===row.edition);if(shot){const image=document.createElement('img');image.alt='Shared gameplay thumbnail';image.src=shot.thumbnail;item.append(image);}host.append(item);}
 $('sharePreviewHint').textContent=model.pending?'Refresh the share preview to include your selected media. Until then this shows the text card.':model.mode==='Exact prepared card'||model.mode==='Exact friend link'?'This is exactly the information prepared for sharing. Nothing is sent automatically.':'This is the text-card preview. Choose extra fields in Share profile.';
}
function refreshOptedPreview(){if(permitted()&&state?.profile&&($('shareAvatar').checked||$('shareTop').checked||$('shareShowcase').checked||$('shareBio').checked)&&typeof $('exportCard').onclick==='function')void $('exportCard').onclick();}
function clearShare(){cardEpoch++;$('cardOut').value='';$('linkOut').value='';const canvas=$('friendQr');canvas.hidden=true;canvas.width=canvas.height=1;$('friendQrDownload').hidden=true;$('friendQrDownload').removeAttribute('href');renderSharePreview();}
const status=t=>{$('status').textContent=t;};
function permitted(){if(pageClosed||!window.TamaKidsRoute||window.TamaKidsRoute.locked||window.TamaKidsRoute.redirect)return false;try{const value=localStorage.getItem('tama-all:kids-lock:v1');return value===null||JSON.parse(value)?.active===false;}catch{return false;}}
window.addEventListener('pagehide',()=>{pageClosed=true;routeGeneration++;clearShare();reviewEpoch++;backupEpoch++;});
window.addEventListener('pageshow',e=>{if(e.persisted){pageClosed=false,ownKey=null,keyEpoch=0;void localSocial({owns:permitted}).then(v=>{if(permitted()){state=v;render(true);}}).catch(()=>{});}});
function button(text,fn){const b=document.createElement('button');b.type='button';b.textContent=text;b.addEventListener('click',fn);return b;}
function p(text){const el=document.createElement('p');el.textContent=text;return el;}
async function write(op,seen=state?.revision){
 if(busy||!permitted())return;
 busy=true;status("Saving…");const generation=routeGeneration,owns=()=>permitted()&&generation===routeGeneration;
 try{const updated=await localSocial({op,seen,owns});if(!owns())return;state=updated;if(op.kind==='profile'||op.kind==='restore'){clearShare();render(true);refreshOptedPreview();}else render();status('Saved locally.');}
 catch(e){if(!owns())return;status(e.message);try{const updated=await localSocial({owns});if(owns()){state=updated;render();}}catch{if(owns())status('Local social storage is unavailable. Your draft was kept.');}}
 finally{busy=false;}
}
async function refreshIdentityKey(){
 const previousFingerprint=ownKey?.proof.fingerprint??null,id=state?.profile?.id,epoch=++keyEpoch,owns=()=>permitted()&&state?.profile?.id===id&&keyEpoch===epoch;
 ownKey=null;$('keyFingerprint').textContent='No local pinned identity key.';$('exportPinnedCard').disabled=true;$('forgetIdentityKey').disabled=true;
 if(!id||!owns())return;
 try{const key=await loadIdentityKey(id,owns);if(!owns())return;ownKey=key;if(previousFingerprint&&previousFingerprint!==(key?.proof.fingerprint??null))clearShare();if(key){$('keyFingerprint').textContent=key.proof.fingerprint;$('exportPinnedCard').disabled=false;$('forgetIdentityKey').disabled=false;}$('createIdentityKey').disabled=Boolean(key);}
 catch(e){if(owns()){$('keyFingerprint').textContent=e.message;$('createIdentityKey').disabled=true;}}
}
const sameProfile=(a,b)=>a?.id===b?.id&&a?.username===b?.username&&a?.tag===b?.tag&&a?.bio===b?.bio;
const formDirty=()=>['username','tag','bio'].some(k=>$(k).value!==(formProfile?.[k]??''));
function render(hydrateProfile=false){
 if(!state||!permitted())return;
 const own=state.profile,renderedRevision=state.revision;
 if(hydrateProfile){$('username').value=own?.username??'';$('tag').value=own?.tag??'';$('bio').value=own?.bio??'';formProfile=own?structuredClone(own):null;formRevision=renderedRevision;}
 else if(sameProfile(own,formProfile))formRevision=renderedRevision;
 $('identity').textContent=own?own.username+'#'+own.tag+' · local/offline':'Create a local identity first.';renderSharePreview();
 $('exportCard').disabled=!own;$('createIdentityKey').disabled=!own||Boolean(ownKey);if(hydrateProfile)void refreshIdentityKey();
 const query=$('search').value.toLowerCase();$('friends').replaceChildren();
 const overlap=f=>new Set((f.top??[]).map(x=>x.model).filter(m=>myTopModels.has(m))).size;
 const similar=$('similarOnly').checked;
 const list=Object.values(state.friends).sort((a,b)=>Number(b.favorite)-Number(a.favorite)||Number(similar)* (overlap(b)-overlap(a))||a.username.localeCompare(b.username));
 for(const f of list.filter(f=>(f.username+'#'+f.tag).toLowerCase().includes(query)&&(!similar||overlap(f)>0))){
  const row=document.createElement('article');if(f.avatar){const img=document.createElement('img');img.src=f.avatar;img.alt='Shared avatar';img.width=64;img.height=64;row.append(img);}row.append(p(f.username+'#'+f.tag+' · '+(live.get(f.id)?.transport==='direct'?'P2P reachable':live.get(f.id)?.transport==='relay'?'Local relay reachable':live.get(f.id)?.transport==='secure-relay'?'HTTPS relay reachable':live.get(f.id)?.transport==='configured-webrtc'?'WebRTC reachable (configured ICE; '+(live.get(f.id)?.route==='direct'?'observed direct':live.get(f.id)?.route==='turn'?'observed TURN':'route unknown')+')':'cached offline card')),p(f.bio||'No shared bio'));if(seen[f.id])row.append(p('Last observed connection '+new Date(seen[f.id].at).toLocaleString()+' · '+(seen[f.id].transport==='direct'?'direct':seen[f.id].transport==='secure-relay'?'HTTPS relay':seen[f.id].transport==='configured-webrtc'?'WebRTC configured ICE':'local relay')));if(live.get(f.id)?.keyVerified)row.append(p('Current link: pinned key possession verified'));row.append(p(f.proof?'Pinned public fingerprint: '+f.proof.fingerprint:'Unverified offline card identity'));if(f.top?.length){if(overlap(f)>0)row.append(p(overlap(f)+' shared Top Tama model(s)'));row.append(p('Self-reported Top Tamas'));for(const r of f.top){const entry=document.createElement('div');entry.append(p((modelName[r.model]||r.model)+' · '+r.edition+' · '+r.minutes+' min'));const snap=f.showcase?.find(x=>x.model===r.model&&x.edition===r.edition);if(snap){const img=document.createElement('img');img.src=snap.thumbnail;img.alt='Shared offline gameplay thumbnail';img.width=128;img.style.maxWidth='100%';entry.append(img,p('Captured '+new Date(snap.capturedAt).toLocaleString()+' · offline card'));}row.append(entry);}}
  for(const [k,label] of [['favorite','Favorite'],['playdates','Allow playdate requests'],['gifts','Allow gift requests'],['profileVisible','Allow profile visibility']]){
   const l=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.checked=f[k];
   l.append(input,document.createTextNode(label));input.addEventListener('change',()=>write({kind:'preferences',id:f.id,favorite:f.favorite,playdates:f.playdates,gifts:f.gifts,profileVisible:f.profileVisible,[k]:input.checked},renderedRevision));row.append(l);
  }
  row.append(button('Remove',()=>write({kind:'remove',id:f.id},renderedRevision)),button('Block',()=>write({kind:'block',id:f.id},renderedRevision)));
  const all=[...row.children],head=document.createElement('div');head.className='social-friend-head';
  if(all[0]?.tagName==='IMG')head.append(all.shift());
  if(all.length)head.append(all.shift());
  const invite=document.createElement('a');invite.className='social-invite-link';invite.textContent=f.playdates?'Invite':'Playdates';invite.href='./#friend='+f.id;invite.target='_blank';invite.rel='noopener noreferrer';head.append(invite);
  const more=document.createElement('details');more.className='social-friend-more';const summary=document.createElement('summary');summary.textContent='Profile & settings';more.append(summary,...all);row.replaceChildren(head,more);row.className='social-friend-row';
  $('friends').append(row);
 }
 const trusted=state.trust?.[own?.id]??{};const pinHost=$('trustedPins');pinHost.replaceChildren();
 for(const [id,proof] of Object.entries(trusted)){const row=document.createElement('article'),label=state.friends[id]?state.friends[id].username+'#'+state.friends[id].tag:'Previously reviewed '+id.slice(0,8);let confirm=false;
  const forget=button('Forget trusted pin',()=>{if(!confirm){confirm=true;forget.textContent='Confirm forget (next link unverified)';return;}write({kind:'forget-friend-pin',id,fingerprint:proof.fingerprint,confirm:true},renderedRevision);});
  row.append(p(label+' · '+proof.fingerprint),forget);pinHost.append(row);
 }
 if(!$('friends').childElementCount)$('friends').append(p('No matching friend cards.'));
 $('blocked').replaceChildren();
 for(const id of Object.keys(state.blocked)){const row=document.createElement('article');row.append(p('Blocked card ID: '+id),button('Unblock',()=>write({kind:'unblock',id},renderedRevision)));$('blocked').append(row);}
}
if(permitted()){
 try{const initial=await localSocial({owns:permitted});if(permitted()){state=initial;render(true);}}catch{status('Local social storage is unavailable. Reload to retry.');}
 $('profile').onsubmit=e=>{e.preventDefault();write({kind:'profile',username:$('username').value,tag:$('tag').value,bio:$('bio').value},formRevision);};
 for(const k of ['shareBio','shareAvatar','shareTop','shareShowcase'])$(k).onchange=()=>{clearShare();refreshOptedPreview();};
 $('exportCard').onclick=async()=>{clearShare();const epoch=cardEpoch;try{const profile=structuredClone(state.profile),shareBio=$('shareBio').checked,avatarWanted=$('shareAvatar').checked,topWanted=$('shareTop').checked,showcaseWanted=$('shareShowcase').checked;if(showcaseWanted&&!topWanted)throw Error('Select Include Top 3 to share matching screenshots.');
 const owns=()=>epoch===cardEpoch&&permitted()&&sameProfile(state?.profile,profile);
 const initialAvatar=avatarWanted?(await readMedia('avatar')).revision:null,initialShowcase=showcaseWanted?(await readShowcaseCaptures()).revision:null;
 if(!owns())return;const avatar=avatarWanted?await shareAvatarThumbnail():null;
 const top=topWanted?topPlayed(await readPlay()).map(r=>({model:r.model,edition:r.edition.slice(0,48),minutes:Math.min(5256000,Math.floor(r.ms/60000))})):null;
 const showcase=showcaseWanted?await shareShowcaseThumbnails(top,owns):null;
 if(!owns())return;
 const [current,latestAvatar,latestShowcase]=await Promise.all([localSocial({owns}),avatarWanted?readMedia('avatar'):null,showcaseWanted?readShowcaseCaptures():null]);
 if(!owns())return;
 if(!sameProfile(current.profile,profile)||avatarWanted&&latestAvatar.revision!==initialAvatar||showcaseWanted&&latestShowcase.revision!==initialShowcase)throw Error('Profile or images changed in another tab. Review and create the card again.');$('cardOut').value=showcaseWanted?cardV4Json(profile,{shareBio,avatar,top,showcase}):avatarWanted||topWanted?cardV2Json(profile,{shareBio,avatar,top}):cardJson(profile,{shareBio});renderSharePreview();
 status(showcaseWanted?'Offline card includes '+showcase.length+' local gameplay thumbnails. Share only with trusted people; copied cards cannot be remotely revoked. No slots or saves included.':'Copy this offline card to share. No screenshots or slot identifiers included.');}catch(e){if(epoch===cardEpoch)status(e.message);}};
 $('createIdentityKey').onclick=async()=>{const id=state?.profile?.id,epoch=++keyEpoch,owns=()=>permitted()&&state?.profile?.id===id&&keyEpoch===epoch;if(!id||!owns())return;$('createIdentityKey').disabled=true;
  try{await createIdentityKey(id,owns);if(owns()){await refreshIdentityKey();status('Local nonexportable identity key created. Share only its public fingerprint.');}}catch(e){if(owns())status(e.message);}finally{if(permitted()&&!ownKey)$('createIdentityKey').disabled=false;}};
 $('exportPinnedCard').onclick=async()=>{if(!permitted()||!ownKey||!state?.profile)return;clearShare();const profile=structuredClone(state.profile),key=ownKey,epoch=keyEpoch,share=$('shareBio').checked,owns=()=>permitted()&&state?.profile?.id===profile.id&&keyEpoch===epoch&&ownKey===key&&$('shareBio').checked===share;
  try{if(await identityFingerprint(profile.id,owns)!==key.proof.fingerprint||!owns())throw Error('Identity key changed. Review again.');$('cardOut').value=cardV3Json(profile,key.proof,{shareBio:share});renderSharePreview();status('Share this public fingerprint card privately; compare the fingerprint through a trusted channel.');}catch(e){if(owns()){status(e.message);await refreshIdentityKey();}}};
 let forgetConfirm=null;
 $('forgetIdentityKey').onclick=async()=>{const id=state?.profile?.id,key=ownKey,epoch=keyEpoch;if(!permitted()||!key||!id)return;
  if(forgetConfirm!==key.proof.fingerprint){forgetConfirm=key.proof.fingerprint;$('forgetIdentityKey').textContent='Confirm forget key (peers must re-review)';return;}
  const owns=()=>permitted()&&keyEpoch===epoch&&state?.profile?.id===id&&ownKey===key;
  try{await forgetIdentityKey(id,key.proof.fingerprint,owns);if(owns()){clearShare();forgetConfirm=null;$('forgetIdentityKey').textContent='Forget local identity key';window.dispatchEvent(new Event('tama-social-policy-changed'));if(typeof BroadcastChannel==='function')try{const c=new BroadcastChannel('tama-social-policy-v1');c.postMessage('changed');c.close();}catch{}await refreshIdentityKey();status('Local key forgotten. Existing peers must review your new key.');}}catch(e){if(owns())status(e.message);}};
 $('copyCard').onclick=()=>{const field=$('cardOut');if(!field.value){status('Create a friend card first.');return;}field.select();if(navigator.clipboard?.writeText)void navigator.clipboard.writeText(field.value).then(()=>status('Friend card copied.'),()=>status('Card selected; use Copy.'));else status('Card selected; use Copy.');};
 $('shareLink').onclick=()=>{if(!permitted())return;clearShare();try{const link=makeFriendShareLink(state.profile,location.href,{shareBio:$('shareBio').checked}),canvas=$('friendQr');drawFriendQr(canvas,link);$('linkOut').value=link;renderSharePreview();$('friendQrDownload').href=canvas.toDataURL('image/png');$('friendQrDownload').hidden=false;canvas.hidden=false;status('Share the link or QR privately. It contains the selected text-only card; no avatar, playtime, screenshot or slot data.');}catch(e){clearShare();status(e.message);}};
 function loadFriendLink(){if(!permitted()||!location.hash.startsWith('#card='))return;reviewEpoch++;review=null;$('reviewPanel').hidden=true;$('cardIn').value='';try{const decoded=parseFriendLink(location.hash);$('cardIn').value=decoded;status('Friend card from link loaded. Review before adding.');}catch(e){status(e.message);}finally{history.replaceState(null,'',location.pathname+location.search);}}
 loadFriendLink();window.addEventListener('hashchange',loadFriendLink);
 $('review').onclick=async()=>{const epoch=++reviewEpoch,text=$('cardIn').value,seen=state?.revision;review=null;$('reviewPanel').hidden=true;$('pinReview').hidden=true;$('confirmPin').checked=false;$('accept').textContent='Add reviewed card';
 try{const decoded=friendInput(text,parseFriendLink),card=parseCard(decoded);if(card.proof)await verifiedPublic(card.proof);let staged=decoded;if(card.avatar||card.showcase){const avatar=card.avatar?await sanitizeSharedAvatar(card.avatar):null;
 if(card.showcase){const showcase=[];for(const x of card.showcase){if(epoch!==reviewEpoch||!permitted()||$('cardIn').value!==text)return;showcase.push({...x,thumbnail:await sanitizeShowcaseThumbnail(x.thumbnail)});}staged=cardV4Json(card,{shareBio:true,avatar,top:card.top,showcase});}
 else staged=cardV2Json(card,{shareBio:true,avatar,top:card.top});}
 if(epoch!==reviewEpoch||$('cardIn').value!==text||!permitted())return;
 const prior=state?.friends?.[card.id],update=Boolean(prior&&!card.proof);
 if(update&&(prior.proof||state.trust?.[state.profile?.id]?.[card.id]||prior.username!==card.username||prior.tag!==card.tag))throw Error('Offline identity changed or is pinned. Review a new identity separately; no downgrade.');
 review={text:staged,seen,id:card.id,pin:Boolean(card.proof),update};$('pinReview').hidden=!card.proof;
 $('accept').textContent=update?'Update cached offline profile':prior&&card.proof?'Pin reviewed key':'Add reviewed card';$('reviewText').textContent=(update?'Replace cached profile bio, avatar, Top 3 and screenshots; existing permissions stay unchanged. Unverified offline card: ':'Unverified offline card: ')+card.username+'#'+card.tag+(card.bio?' · '+card.bio:'')+(card.proof?' · compare public fingerprint '+card.proof.fingerprint:'')+(card.showcase?' · includes '+card.showcase.length+' gameplay thumbnails.':'');$('reviewPanel').hidden=false;}catch(e){if(epoch===reviewEpoch)status(e.message);}};
 $('cardIn').oninput=()=>{reviewEpoch++;review=null;$('reviewPanel').hidden=true;};
 $('accept').onclick=()=>{if(review){const {text,seen,id,pin,update}=review;if(pin&&!$('confirmPin').checked){status('Compare and explicitly approve the public fingerprint first.');return;}review=null;$('reviewPanel').hidden=true;write({kind:update?'refresh-offline':pin&&state.friends[id]?'pin-friend':'import',id,text,pin},seen);}};
 $('decline').onclick=()=>{reviewEpoch++;review=null;$('reviewPanel').hidden=true;};
 $('search').oninput=()=>render();$('similarOnly').onchange=()=>render();
 $('exportBackup').onclick=()=>{$('backupOut').value=backupJson(state);status('Private backup ready to copy.');};
 $('reviewBackup').onclick=async()=>{const epoch=++backupEpoch,text=$('backupIn').value,seen=state?.revision;restoreReview=null;$('restorePanel').hidden=true;$('backupPinReviews').replaceChildren();
 try{const b=parseBackup(text),owner=state.localOwnerId??state.profile?.id;if(owner&&b.profile?.id!==owner)throw Error('This browser keeps media and playtime for one owner. Use a separate browser profile for a different owner.');for(const f of Object.values(b.friends)){if(f.proof)await verifiedPublic(f.proof);if(f.avatar)f.avatar=await sanitizeSharedAvatar(f.avatar);if(f.showcase){for(const x of f.showcase){if(epoch!==backupEpoch||!permitted())return;x.thumbnail=await sanitizeShowcaseThumbnail(x.thumbnail);}}if(epoch!==backupEpoch||!permitted())return;}
 if($('backupIn').value!==text)return;const trust=state.trust?.[b.profile?.id]??{},pendingPins=[];
 for(const f of Object.values(b.friends)){if(f.proof&&trust[f.id]&&trust[f.id].fingerprint!==f.proof.fingerprint)throw Error('Backup conflicts with a pinned friend. Do not restore a replacement key.');if(f.proof&&!trust[f.id]&&!(b.profile?.id===state.profile?.id&&state.friends[f.id]?.proof?.fingerprint===f.proof.fingerprint)){
 const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';label.append(check,document.createTextNode('I independently compared '+f.username+'#'+f.tag+' fingerprint '+f.proof.fingerprint));$('backupPinReviews').append(label);pendingPins.push({id:f.id,fingerprint:f.proof.fingerprint,check});
 }}
 restoreReview={text:backupJson(b),seen,pendingPins};$('restoreText').textContent='Replace with '+(b.profile?b.profile.username+'#'+b.profile.tag:'no profile')+' and '+Object.keys(b.friends).length+' friend cards? Current blocks remain enforced. Restored contacts cannot grant new permissions; enable each one separately. Export your current backup first.';$('restorePanel').hidden=false;}catch(e){if(epoch===backupEpoch)status(e.message);}};
 $('backupIn').oninput=()=>{backupEpoch++;restoreReview=null;$('restorePanel').hidden=true;};
 $('restore').onclick=()=>{if(restoreReview){const {text,seen,pendingPins}=restoreReview;if(pendingPins.some(x=>!x.check.checked)){status('Review every new pinned fingerprint first.');return;}const reviewedPins=pendingPins.map(({id,fingerprint})=>({id,fingerprint}));restoreReview=null;$('restorePanel').hidden=true;write({kind:'restore',text,reviewedPins},seen);}};
 $('cancelRestore').onclick=()=>{backupEpoch++;restoreReview=null;$('restorePanel').hidden=true;};
}

const urls=new Map(),galleryUrls=new Set(),showcaseUrls=new Set();let galleryViewEpoch=0,playViewEpoch=0;
function displayMedia(imgId,fallbackId,row){
 const img=$(imgId),old=urls.get(imgId);if(old){URL.revokeObjectURL(old);urls.delete(imgId);}
 if(row?.media){const url=URL.createObjectURL(row.media.blob);urls.set(imgId,url);img.src=url;img.hidden=false;$(fallbackId).hidden=true;}
 else{img.removeAttribute('src');img.hidden=true;$(fallbackId).hidden=false;}
}
async function refreshMedia(){
 if(!permitted())return;
 const [avatar,featured,latest,gallery]=await Promise.all([...['avatar','featured','latest'].map(readMedia),readCaptureGallery()]);if(!permitted())return;
 displayMedia('avatarPreview','avatarFallback',avatar);
 const shown=featured.media?featured:latest;displayMedia('screenPreview','screenFallback',shown);
 $('screenInfo').textContent=shown.media?(featured.media?(shown.media.model?'Pinned gameplay capture':'Pinned custom image'):'Latest local gameplay capture')+' · '+new Date(shown.media.at).toLocaleString():'';
 renderGallery(gallery,featured.revision);
}
function renderGallery(gallery,featuredRevision){
 const epoch=++galleryViewEpoch,host=$('captureGallery');for(const u of galleryUrls)URL.revokeObjectURL(u);galleryUrls.clear();host.replaceChildren();
 for(const entry of gallery.captures){const row=document.createElement('article'),img=document.createElement('img'),src=URL.createObjectURL(entry.media.blob);galleryUrls.add(src);img.src=src;img.alt='Local gameplay capture';img.width=128;
  row.append(img,p((modelName[entry.media.model]||entry.media.model||'Local gameplay')+' · '+(entry.media.edition||'Unspecified edition')+' · '+new Date(entry.media.at).toLocaleString()),button('Pin this capture',async()=>{const owns=()=>permitted()&&epoch===galleryViewEpoch;try{await pinCapture(entry.id,gallery.revision,featuredRevision,owns);if(owns()){await refreshMedia();$('mediaStatus').textContent='Local gameplay capture pinned.';}}catch(e){if(owns())$('mediaStatus').textContent=e.message;}}));host.append(row);
 }
 $('clearCaptures').disabled=!gallery.captures.length;let confirmed=false;$('clearCaptures').textContent='Clear local captures';
 $('clearCaptures').onclick=async()=>{if(!permitted()||epoch!==galleryViewEpoch)return;if(!confirmed){confirmed=true;$('clearCaptures').textContent='Confirm clear local captures (keeps pinned image)';return;}
  clearShare();const owns=()=>permitted()&&epoch===galleryViewEpoch;try{await clearCaptureGallery(gallery.revision,owns);if(owns()){await refreshMedia();void renderPlay();$('mediaStatus').textContent='Local captures cleared; pinned image kept.';}}catch(e){if(owns())$('mediaStatus').textContent=e.message;}};
}
const mediaEpoch=new Map();
async function changeMedia(kind,file){
 if(!permitted())return;
 const text=$('mediaStatus');text.textContent='Checking image…';const epoch=(mediaEpoch.get(kind)||0)+1;mediaEpoch.set(kind,epoch);const owns=()=>permitted()&&mediaEpoch.get(kind)===epoch;
 try{const prior=await readMedia(kind),media=file===null?null:await normalizeMedia(file,kind);if(!owns())return;await writeMedia(kind,media,prior.revision,owns);if(owns()){clearShare();await refreshMedia();refreshOptedPreview();text.textContent='Saved locally.';}}
 catch(e){if(owns())text.textContent=e.message;}
}
if(permitted()){
 void refreshMedia().catch(e=>{$('mediaStatus').textContent=e.message;});
 $('avatarFile').onchange=e=>{if(e.target.files[0])void changeMedia('avatar',e.target.files[0]);e.target.value='';};
 $('featuredFile').onchange=e=>{if(e.target.files[0])void changeMedia('featured',e.target.files[0]);e.target.value='';};
 $('resetAvatar').onclick=()=>void changeMedia('avatar',null);
 $('resetFeatured').onclick=()=>void changeMedia('featured',null);
 window.addEventListener('pagehide',()=>{for(const u of urls.values())URL.revokeObjectURL(u);urls.clear();for(const u of galleryUrls)URL.revokeObjectURL(u);galleryUrls.clear();galleryViewEpoch++;playViewEpoch++;for(const u of showcaseUrls)URL.revokeObjectURL(u);showcaseUrls.clear();});
 window.addEventListener('pageshow',e=>{if(e.persisted){void refreshMedia();void renderPlay();}});
}


function duration(ms){const sec=Math.floor(ms/1000);return Math.floor(sec/3600)+'h '+Math.floor(sec%3600/60)+'m '+sec%60+'s';}
async function renderPlay(){
 if(!permitted())return;const el=$('topPlayed'),epoch=++playViewEpoch,owns=()=>permitted()&&epoch===playViewEpoch;
 try{const [data,showcase]=await Promise.all([readPlay(),readShowcaseCaptures()]);if(!owns())return;
  const rows=topPlayed(data);myTopModels=new Set(rows.map(x=>x.model));render();el.replaceChildren();
  for(const u of showcaseUrls)URL.revokeObjectURL(u);showcaseUrls.clear();
  for(const r of rows){const a=document.createElement('article');a.append(p((modelName[r.model]||r.model)+' · '+r.edition+' · '+duration(r.ms)),p('Last played '+new Date(r.lastPlayed).toLocaleString()));
   const saved=showcase.captures.find(x=>x.media.model===r.model&&x.media.edition===r.edition);
   if(saved){const img=document.createElement('img'),url=URL.createObjectURL(saved.media.blob);showcaseUrls.add(url);img.src=url;img.alt='Latest local gameplay capture for '+(modelName[r.model]||r.model);img.width=128;img.style.maxWidth='100%';a.append(img,p('Captured '+new Date(saved.media.at).toLocaleString()));}
   else a.append(p('No local capture for this edition yet.'));
   for(const slot of r.slots)a.append(p(slot.label+' · '+duration(slot.ms)));el.append(a);
  }if(!rows.length)el.append(p('No recorded active playtime yet.'));
 }catch(e){if(owns())el.replaceChildren(p(e.message));}
}
if(permitted()){$('autoCapture').checked=autoCaptureEnabled();$('autoCapture').onchange=()=>{try{clearShare();setAutoCapture($('autoCapture').checked);$('mediaStatus').textContent='Local capture setting saved.';}catch(e){$('mediaStatus').textContent=e.message;}$('autoCapture').checked=autoCaptureEnabled();};$('refreshPlay').onclick=()=>{void renderPlay();void refreshMedia();};void renderPlay();}

if(permitted()){
 const refreshSeen=async()=>{try{seen=await readSeen();render();}catch{}};
 window.addEventListener('tama-social-reach',e=>{const x=e.detail;if(x?.reachable===true)live.set(x.id,{transport:x.transport,route:x.route,keyVerified:x.keyVerified===true});else live.delete(x?.id);render();});
 window.addEventListener('tama-social-seen',()=>void refreshSeen());async function checkDisplayedKey(){if(!permitted()||!state?.profile)return;try{const actual=await identityFingerprint(state.profile.id,permitted);if(actual!==(ownKey?.proof.fingerprint??null))void refreshIdentityKey();}catch{}}
 async function refreshPolicyState(){
  if(!permitted())return;const epoch=++policyEpoch,owns=()=>permitted()&&epoch===policyEpoch;
  try{const updated=await localSocial({owns});if(!owns()||!state||updated.revision<=state.revision)return;
   const changedProfile=!sameProfile(updated.profile,state.profile),dirty=formDirty();
   state=updated;if(changedProfile)clearShare();
   // A local draft must not be silently rebased across a conflicting profile edit.
   render(changedProfile&&!dirty);if(changedProfile&&dirty)status('Profile changed in another tab. Reload to review before saving this draft.');
  }catch{}
 }
 const refreshExternalPolicy=()=>{void refreshPolicyState();void checkDisplayedKey();};
 window.addEventListener('focus',refreshExternalPolicy);let keyChannel;
 function openKeyChannel(){if(keyChannel||typeof BroadcastChannel!=='function')return;try{keyChannel=new BroadcastChannel('tama-social-policy-v1');keyChannel.onmessage=e=>{if(e.data==='changed')refreshExternalPolicy();};}catch{}}
 openKeyChannel();window.addEventListener('pagehide',()=>{keyChannel?.close();keyChannel=null;});window.addEventListener('pageshow',()=>{openKeyChannel();refreshExternalPolicy();});window.addEventListener('tama-social-profile-refreshed',()=>void localSocial({owns:permitted}).then(v=>{if(permitted()){state=v;render();}}).catch(()=>{}));void refreshSeen();
}
