import {proofShape,verifiedPublic} from './peer-proof.mjs';
import {imageDimensions} from './profile-media.mjs';
// Adult-only local social ledger. It never opens a guest, save, or key database.
const DB='tama-social-v1', STORE='state', KEY='adult', LIMIT=512;
const idOK=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(x);
const bytes=x=>new TextEncoder().encode(x).length;
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const keys=(x,k)=>plain(x)&&Object.keys(x).sort().join(',')===k;
export function identity(username,tag,bio=''){
 if(typeof username!=='string'||!/^[A-Za-z0-9_]{3,24}$/.test(username)||typeof tag!=='string'||!/^[0-9]{4}$/.test(tag)||typeof bio!=='string'||Array.from(bio).length>160||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(bio))throw Error('Invalid friend identity or bio');
 return {username,tag,bio};
}
const sharedModels=new Set(['paradise','idl','fouru','on','ps','id','fouruplus','pluscolor','p1','p2','tamago','friends','smart','pix','pixparty','mylab']);
export function sharedExtras(avatar,top){
 if(avatar!==null){if(typeof avatar!=='string'||avatar.length>45000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(avatar))throw Error('Invalid shared avatar.');
  const b=Uint8Array.from(atob(avatar.split(',')[1]),c=>c.charCodeAt(0));if(b.length>32768)throw Error('Shared avatar too large.');
  const dim=imageDimensions(b,'image/jpeg');if(dim.w>96||dim.h>96)throw Error('Shared avatar dimensions exceed thumbnail limit.');}
 if(top!==null){if(!Array.isArray(top)||top.length>3)throw Error('Invalid shared Top 3.');const seen=new Set();
  for(const item of top){if(!keys(item,'edition,minutes,model')||!sharedModels.has(item.model)||typeof item.edition!=='string'||item.edition.length>48||/[\x00-\x1f\x7f]/.test(item.edition)||!Number.isSafeInteger(item.minutes)||item.minutes<0||item.minutes>5256000)throw Error('Invalid shared playtime.');
   const key=item.model+'\0'+item.edition;if(seen.has(key))throw Error('Duplicated shared playtime.');seen.add(key);
  }
 }
 return {avatar,top:top===null?null:top.map(x=>({...x}))};
}
// v4 media cards are offline JSON only. A screenshot is scoped to an explicitly
// shared Top 3 model/edition, never a slot identifier, raw save or external URL.
export function sharedShowcase(showcase,top){
 if(!Array.isArray(top)||!Array.isArray(showcase)||showcase.length>3)throw Error('Invalid shared showcase.');
 const allowed=new Set(top.map(x=>x.model+'\0'+x.edition)),seen=new Set();
 for(const x of showcase){
  if(!keys(x,'capturedAt,edition,model,thumbnail')||typeof x.model!=='string'||typeof x.edition!=='string'||!Number.isSafeInteger(x.capturedAt)||x.capturedAt<0||x.capturedAt>8640000000000000)throw Error('Invalid showcase entry.');
  const k=x.model+'\0'+x.edition;if(!allowed.has(k)||seen.has(k))throw Error('Showcase must match shared Top 3.');seen.add(k);
  if(typeof x.thumbnail!=='string'||x.thumbnail.length>8300||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(x.thumbnail))throw Error('Invalid showcase image.');
  const b=Uint8Array.from(atob(x.thumbnail.split(',')[1]),c=>c.charCodeAt(0));
  if(b.length>6144)throw Error('Showcase image exceeds limit.');const d=imageDimensions(b,'image/jpeg');
  if(d.w>128||d.h>128)throw Error('Showcase dimensions exceed limit.');
 }
 return showcase.map(x=>({...x}));
}
export function parseCard(text){
 if(typeof text!=='string'||bytes(text)>50000)throw Error('Invalid friend card size');
 const c=JSON.parse(text);
 if(!plain(c)||c.kind!=='tama-friend-card'||!idOK(c.id))throw Error('Invalid friend card');
 if(c.version===1){if(bytes(text)>2048||!keys(c,'bio,id,kind,tag,username,version'))throw Error('Invalid friend card');return {id:c.id,...identity(c.username,c.tag,c.bio)};}
 if(c.version===3&&keys(c,'bio,id,kind,proof,tag,username,version')){if(bytes(text)>2048)throw Error('Pinned card too large.');return {id:c.id,...identity(c.username,c.tag,c.bio),proof:proofShape(c.proof)};}
 if(c.version===4&&keys(c,'avatar,bio,id,kind,showcase,tag,top,username,version')){const more=sharedExtras(c.avatar,c.top);return {id:c.id,...identity(c.username,c.tag,c.bio??''),...more,showcase:sharedShowcase(c.showcase,more.top)};}
 if(c.version===2&&keys(c,'avatar,bio,id,kind,tag,top,username,version'))return {id:c.id,...identity(c.username,c.tag,c.bio??''),...sharedExtras(c.avatar,c.top)};
 throw Error('Invalid friend card version or schema.');
}
// Share links intentionally carry only v1 text cards. Media requires explicit card review.
export function parseFriendLink(fragment){
 if(typeof fragment!=='string'||!/^#card=[A-Za-z0-9_-]{1,3000}$/.test(fragment))throw Error('Invalid friend link');
 const raw=fragment.slice(6),b=atob(raw.replace(/-/g,'+').replace(/_/g,'/'));
 if(btoa(b).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')!==raw)throw Error('Invalid friend link encoding');
 const text=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(b,c=>c.charCodeAt(0)));
 if(JSON.parse(text)?.version!==1)throw Error('Friend links carry text-only v1 cards');
 parseCard(text);return text;
}
export function cardV2Json(profile,{shareBio=false,avatar=null,top=null}={}){
 if(!idOK(profile?.id))throw Error('Create a profile first');const p=identity(profile.username,profile.tag,shareBio===true?profile.bio:'');
 return JSON.stringify({kind:'tama-friend-card',version:2,id:profile.id,...p,bio:shareBio===true?p.bio:null,...sharedExtras(avatar,top)});
}
export function cardV4Json(profile,{shareBio=false,avatar=null,top,showcase}={}){
 if(!idOK(profile?.id))throw Error('Create a profile first');const p=identity(profile.username,profile.tag,shareBio===true?profile.bio:'');
 const more=sharedExtras(avatar,top),text=JSON.stringify({kind:'tama-friend-card',version:4,id:profile.id,...p,bio:shareBio===true?p.bio:null,...more,showcase:sharedShowcase(showcase,more.top)});
 if(bytes(text)>50000)throw Error('Combined profile images are too large. Share screenshots without the avatar.');return text;
}
export function cardV3Json(profile,proof,{shareBio=false}={}){
 if(!idOK(profile?.id))throw Error('Create a profile first.');
 return JSON.stringify({kind:'tama-friend-card',version:3,id:profile.id,...identity(profile.username,profile.tag,shareBio===true?profile.bio:''),proof:proofShape(proof)});
}
export function cardJson(profile,{shareBio=false}={}){
 if(!idOK(profile?.id))throw Error('Create a profile first');
 return JSON.stringify({kind:'tama-friend-card',version:1,id:profile.id,...identity(profile.username,profile.tag,shareBio===true?profile.bio:'')});
}
const empty=()=>({revision:0,profile:null,friends:{},blocked:{}});
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const label=x=>x.username.toLowerCase()+'#'+x.tag;
const pref=['favorite','playdates','gifts','profileVisible'];
export function reduceSocial(state,op){
 // Local trust tombstones survive ordinary friend removal/backup replacement.
 // A matching owner UUID never silently downgrades a reviewed pin.
 const allTrust=structuredClone(state.trust??{}),owner=state.profile?.id;
 // Media and play history are browser-local single-owner stores for now.
 // Never rebind those pixels or activity to a different profile through import.
 const localOwner=state.localOwnerId??owner??null;
 if(localOwner&&owner&&localOwner!==owner)throw Error('Local owner identity conflicts; use a separate browser profile.');
 // An old backup cannot remove a local block or silently grant privacy permission.
 // Remember blocks by owner UUID even when another profile is temporarily restored.
 const allBlocks=structuredClone(state.localBlocks??{});
 if(owner)allBlocks[owner]={...state.blocked};
 const trusted=owner?(allTrust[owner]??{}):{};
 for(const f of Object.values(state.friends)){if(f.proof){if(trusted[f.id]&&trusted[f.id].fingerprint!==f.proof.fingerprint)throw Error('Stored friend pin conflicts.');trusted[f.id]=proofShape(f.proof);}}
 if(owner&&Object.keys(trusted).length)allTrust[owner]=trusted;
 function checkPin(trust,id,proof){const prior=trust[id];if(prior&&(!proof||prior.fingerprint!==proof.fingerprint))throw Error('Previously pinned friend requires its exact reviewed key; no downgrade.');if(proof&&!prior){if(Object.keys(trust).length>=LIMIT)throw Error('Local pinned-key list is full.');trust[id]=proofShape(proof);}}
 switch(op.kind){
  case 'profile':{if(localOwner&&!owner)throw Error('Restore the original owner profile first.');const p=identity(op.username,op.tag,op.bio);if(Object.values(state.friends).some(f=>label(f)===label(p)))throw Error('This code is already in your list');state.profile={id:state.profile?.id??crypto.randomUUID(),...p};break;}
  case 'import':{const c=parseCard(op.text);if(!state.profile||c.id===state.profile.id||has(state.blocked,c.id)||has(state.friends,c.id)||Object.values(state.friends).some(f=>label(f)===label(c))||label(state.profile)===label(c))throw Error('Self, blocked, duplicate, or colliding friend card');if(Object.keys(state.friends).length>=LIMIT)throw Error('Friends list is full');if(c.proof&&op.pin!==true)throw Error('Compare the peer fingerprint before pinning.');checkPin(trusted,c.id,c.proof);if(Object.keys(trusted).length)allTrust[state.profile.id]=trusted;state.friends[c.id]={...c,...(c.proof?{avatar:null,top:null}:{}),favorite:false,playdates:false,gifts:false,profileVisible:false};break;}
  case 'pin-friend':{const c=parseCard(op.text),old=state.friends[c.id];if(!old||has(state.blocked,c.id)||!c.proof||op.pin!==true||label(old)!==label(c)||old.proof)throw Error('Pin requires the matching existing unpinned friend and explicit review.');checkPin(trusted,c.id,c.proof);allTrust[state.profile.id]=trusted;state.friends[c.id]={...old,avatar:old.avatar??null,top:old.top??null,proof:c.proof};break;}
  case 'refresh-offline':{
   // User-reviewed replacement of an already cached unpinned offline card.
   // It cannot authenticate an identity change, grant a permission, or
   // downgrade a previously pinned friend.
   const id=op.id,old=state.friends[id];
   if(!idOK(id)||!state.profile||id===state.profile.id||has(state.blocked,id)||!old||old.proof||trusted[id])throw Error('Only a matching unpinned offline friend can refresh this card.');
   const c=parseCard(op.text);
   if(c.id!==id||c.proof||c.username!==old.username||c.tag!==old.tag)throw Error('Offline identity changed. Review a new identity separately.');
   state.friends[id]={...old,bio:c.bio,avatar:c.avatar??null,top:c.top??null};
   if(c.showcase)state.friends[id].showcase=c.showcase;else delete state.friends[id].showcase;
   break;
  }
  case 'refresh-friend':{const id=op.id,old=state.friends[id];if(!idOK(id)||!state.profile||id===state.profile.id||has(state.blocked,id)||!old||old.profileVisible!==true)throw Error('Friend profile permission changed.');
   if(typeof op.text!=='string'||bytes(op.text)>2048)throw Error('Invalid shared profile size.');
   const raw=JSON.parse(op.text),c=parseCard(op.text);if(c.id!==id||![1,2].includes(raw.version)||raw.version===2&&raw.avatar!==null)throw Error('Updated profile does not match reviewed text identity.');
   if(label(c)===label(state.profile)||Object.values(state.friends).some(f=>f.id!==id&&label(f)===label(c)))throw Error('Updated friend code collides with existing profile.');
   state.friends[id]={...old,username:c.username,tag:c.tag,bio:c.bio,avatar:old.avatar??null,top:c.top??null};if(old.showcase){if(c.top)state.friends[id].showcase=old.showcase.filter(x=>c.top.some(t=>t.model===x.model&&t.edition===x.edition));else delete state.friends[id].showcase;}break;}
  case 'unblock':{if(!idOK(op.id)||!has(state.blocked,op.id))throw Error('No such blocked friend');delete state.blocked[op.id];break;}
  case 'remove':case 'block':case 'preferences':{if(!idOK(op.id)||!has(state.friends,op.id))throw Error('No such friend');if(op.kind==='block'){if(Object.keys(state.blocked).length>=LIMIT)throw Error('Block list is full');state.blocked[op.id]=true;}if(op.kind!=='preferences')delete state.friends[op.id];else{for(const field of pref)if(typeof op[field]!=='boolean')throw Error('Invalid preference');for(const field of pref)state.friends[op.id][field]=op[field];}break;}
  case 'forget-friend-pin':{const prior=trusted[op.id];if(!idOK(op.id)||!prior||op.fingerprint!==prior.fingerprint||op.confirm!==true)throw Error('Review the exact old friend fingerprint first.');delete trusted[op.id];if(state.friends[op.id])delete state.friends[op.id].proof;allTrust[owner]=trusted;break;}
  case 'restore':{const restored=parseBackup(op.text),target=restored.profile?.id,targetTrust=target?(allTrust[target]??{}):{},reviewed=Array.isArray(op.reviewedPins)?op.reviewedPins:[];
   if(localOwner&&target!==localOwner)throw Error('This browser keeps media and playtime for one owner. Restore the original profile, or use a separate browser profile for a different owner.');
   if(target){
    restored.blocked={...(allBlocks[target]??{}),...restored.blocked};
    if(Object.keys(restored.blocked).length>LIMIT)throw Error('Combined block list is full; review blocks before restoring.');
    for(const id of Object.keys(restored.blocked))delete restored.friends[id];
   }
   for(const f of Object.values(restored.friends)){
    const old=target===owner?state.friends[f.id]:null;
    for(const key of ['playdates','gifts','profileVisible'])f[key]=old?.[key]===true&&f[key]===true;
    const prior=targetTrust[f.id];
    if(prior){if(f.proof&&f.proof.fingerprint!==prior.fingerprint)throw Error('Backup conflicts with an existing pinned friend; forget deliberately before re-reviewing.');f.proof=prior;f.avatar=f.avatar??null;f.top=f.top??null;}
    else if(f.proof){if(!reviewed.some(r=>r?.id===f.id&&r.fingerprint===f.proof.fingerprint))throw Error('Review each new backup fingerprint before trusting it.');checkPin(targetTrust,f.id,f.proof);}
   }
   if(target&&Object.keys(targetTrust).length)allTrust[target]=targetTrust;state.profile=restored.profile;state.friends=restored.friends;state.blocked=restored.blocked;break;}
  default:throw Error('Unknown social action');
 }
 if(Object.keys(allTrust).length)state.trust=allTrust;
 const currentOwner=state.profile?.id;
 if(localOwner||currentOwner)state.localOwnerId=localOwner??currentOwner;
 if(currentOwner){
  if(!has(allBlocks,currentOwner)&&Object.keys(allBlocks).length>=LIMIT)throw Error('Local profile history is full.');
  allBlocks[currentOwner]={...state.blocked};
 }
 if(Object.keys(allBlocks).length)state.localBlocks=allBlocks;
 return state;
}
export function backupJson(state){
 return JSON.stringify({kind:'tama-social-backup',version:1,profile:state.profile,friends:Object.values(state.friends),blocked:Object.keys(state.blocked)});
}
export function parseBackup(text){
 if(typeof text!=='string'||bytes(text)>24*1048576)throw Error('Invalid backup size');
 const b=JSON.parse(text);
 if(!keys(b,'blocked,friends,kind,profile,version')||b.kind!=='tama-social-backup'||b.version!==1||!Array.isArray(b.friends)||b.friends.length>LIMIT||!Array.isArray(b.blocked)||b.blocked.length>LIMIT)throw Error('Invalid social backup');
 const out=empty(), labels=new Set();
 if(b.profile!==null){
  if(!keys(b.profile,'bio,id,tag,username')||!idOK(b.profile.id))throw Error('Invalid profile in backup');
  out.profile={id:b.profile.id,...identity(b.profile.username,b.profile.tag,b.profile.bio)};labels.add(label(out.profile));
 }
 for(const id of b.blocked){
  if(!idOK(id)||has(out.blocked,id)||id===out.profile?.id)throw Error('Invalid blocked list');
  out.blocked[id]=true;
 }
 for(const f of b.friends){
  const hasShowcase=Object.hasOwn(f??{},'showcase'),suffix=hasShowcase?'showcase,':'';const extended=keys(f,'avatar,bio,favorite,gifts,id,playdates,profileVisible,'+suffix+'tag,top,username'),pinned=keys(f,'avatar,bio,favorite,gifts,id,playdates,profileVisible,proof,'+suffix+'tag,top,username');
  if((!pinned&&!extended&&!keys(f,'bio,favorite,gifts,id,playdates,profileVisible,tag,username'))||!idOK(f.id)||!out.profile||f.id===out.profile.id||has(out.blocked,f.id)||has(out.friends,f.id)||pref.some(k=>typeof f[k]!=='boolean'))throw Error('Invalid friend in backup');
  const card={id:f.id,...identity(f.username,f.tag,f.bio),...(extended||pinned?sharedExtras(f.avatar,f.top):{}),...(pinned?{proof:proofShape(f.proof)}:{}),...(hasShowcase?{showcase:sharedShowcase(f.showcase,f.top)}:{})};
  if(labels.has(label(card)))throw Error('Duplicate friend code in backup');labels.add(label(card));
  out.friends[f.id]={...card,...Object.fromEntries(pref.map(k=>[k,f[k]]))};
 }
 return out;
}
function open(idb){return new Promise((resolve,reject)=>{const r=idb.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
export async function localSocial({op,seen,idb=globalThis.indexedDB,owns=()=>true}={}){
 const check=()=>{if(typeof owns!=='function'||!owns())throw Error('Social workspace changed. Reopen and review first.');};check();
 const owned=op===undefined?undefined:structuredClone(op),reviewed=seen;
 if(owned?.kind==='import'||owned?.kind==='pin-friend'){const card=parseCard(owned.text);if(card.proof)await verifiedPublic(card.proof);check();}
 if(owned?.kind==='restore'){const backup=parseBackup(owned.text);for(const f of Object.values(backup.friends)){if(f.proof)await verifiedPublic(f.proof);check();}}
 const db=await open(idb);
 try{check();const saved=await new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,owned?'readwrite':'readonly'),s=tx.objectStore(STORE),req=s.get(KEY);let result,failure;
  tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(failure??tx.error??Error('Social transaction aborted'));
  req.onsuccess=()=>{try{check();const state=req.result??empty();if(!owned){result=state;return;}
   if(!Number.isSafeInteger(reviewed)||reviewed!==state.revision||reviewed===Number.MAX_SAFE_INTEGER)throw Error('Friends list changed. Reload and review again.');
   result=reduceSocial(state,owned);result.revision=reviewed+1;check();const put=s.put(result,KEY);put.onsuccess=()=>{try{check();}catch(err){failure=err;tx.abort();}};
  }catch(err){failure=err;tx.abort();}};
 });if(owned&&typeof window!=='undefined'){
  // Signal only that local policy changed; never broadcast identity or profile data.
  window.dispatchEvent(new Event('tama-social-policy-changed'));
  if(typeof BroadcastChannel==='function')try{const channel=new BroadcastChannel('tama-social-policy-v1');channel.postMessage('changed');channel.close();}catch{}
 }return saved;}finally{db.close();}
}
