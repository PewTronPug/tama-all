import {getLock,createLock,enableKids,unlockKids,LOCK_KEY} from './parent-lock.mjs';
import {listAdultRoms,modelInfo,setKidShelf,readKidShelf,readKidPreview,makePlayTicket} from './kid-store.mjs';
const $=id=>document.getElementById(id),root=new URL('../',location.href);
const clearTicket=()=>{try{sessionStorage.removeItem('tama-all:kids-play:v1');}catch{}};
let cards=[],position=0,imageURL,queued=null,gesture=null,drawSerial=0,activeProfile=null;
let installPrompt, cardMotion;
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
const installControls=[$('installKids'),$('installFromParents')];
window.addEventListener('beforeinstallprompt',e=>{
 e.preventDefault();installPrompt=e;
 for(const button of installControls)button.hidden=false;
});
for(const button of installControls)button.onclick=async()=>{
 if(!installPrompt)return;
 const pending=installPrompt;installPrompt=null;
 for(const control of installControls)control.hidden=true;
 await pending.prompt().catch(()=>{});
};

clearTicket();
const showError=(id,e)=>$(id).textContent=e.message||String(e);
async function show(){
 const config=getLock();
 $('setup').hidden=Boolean(config?.active);$('shelf').hidden=!config?.active;
 if(config?.invalid){
  $('play').disabled=true;$('carousel').hidden=true;
  $('shelfStatus').textContent='Parent settings could not be read. Your games were not changed.';
  return;
 }
 if(config?.active){
  activeProfile=config.profile;cards=await readKidShelf(config.profile,{withPreviews:false});
  let last;try{last=localStorage.getItem('tama-all:kids-last-title:'+activeProfile);}catch{}
  position=Math.max(0,cards.findIndex(card=>card.id===last));draw();return;
 }
 const [rows,previous]=await Promise.all([listAdultRoms(),config?.profile?readKidShelf(config.profile,{withPreviews:false}):[]]);
 const chosen=new Set(previous.map(c=>c.id));
 $('rtc').checked=config?.rtc===true;
 $('kidSound').checked=config?.sound===true;
 $('gameChoices').replaceChildren(...rows.map(row=>{
  const label=document.createElement('label');label.className='choice';const control=document.createElement('input');
  control.type='checkbox';control.name='games';control.value=row.id;control.checked=chosen.has(row.id);
  label.append(control,document.createTextNode(modelInfo(row.model)[0]+' · '+row.name));return label;
 }));
 if(!rows.length)$('gameChoices').textContent='No games yet. Use Add ROM on a device in Regular Mode first.';
}
function draw(){
 const serial=++drawSerial;
 if(imageURL){URL.revokeObjectURL(imageURL);imageURL=null;}
 const card=cards[position];
 $('carousel').hidden=!card;$('play').disabled=!card;
 $('shelfStatus').textContent=card?'':'A parent can add games.';
 if(!card)return;
 $('gamePreview').src=new URL('device-icons/'+card.icon+'.svg',root);
 $('gamePreview').alt='Picture of '+card.label;
 if(activeProfile)void readKidPreview(activeProfile,card.id).then(preview=>{
  if(!preview||serial!==drawSerial)return;
  imageURL=URL.createObjectURL(preview);
  $('gamePreview').src=imageURL;$('gamePreview').alt='Last saved picture of '+card.label;
 }).catch(()=>{});
 $('gameTitle').textContent=card.label;$('counter').textContent=(position+1)+' / '+cards.length;
 $('prev').disabled=cards.length<2;$('next').disabled=cards.length<2;
}
function move(step){
 if(cards.length<2)return;
 position=(position+step+cards.length)%cards.length;draw();
 cardMotion?.cancel();
 if(!reduceMotion.matches&&$('card').animate){
  cardMotion=$('card').animate([
   {transform:'translateX('+Math.sign(step)*16+'px) scale(.985)',opacity:.72},
   {transform:'translateX(0) scale(1)',opacity:1}
  ],{duration:180,easing:'cubic-bezier(.2,.75,.25,1)'});
 }
}
$('prev').onclick=()=>move(-1);$('next').onclick=()=>move(1);
$('carousel').addEventListener('pointerdown',e=>{if(!e.target.closest('button'))gesture={id:e.pointerId,x:e.clientX,y:e.clientY};},{passive:true});
$('carousel').addEventListener('pointerup',e=>{if(gesture?.id!==e.pointerId)return;const x=e.clientX-gesture.x,y=e.clientY-gesture.y;gesture=null;if(Math.abs(x)>33&&Math.abs(x)>1.2*Math.abs(y))move(x<0?1:-1);});
$('carousel').addEventListener('pointercancel',()=>gesture=null);
window.addEventListener('keydown',e=>{if($('shelf').hidden||$('parentDialog').open)return;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(e.key==='ArrowLeft'?-1:1);}});
$('play').onclick=()=>{
 const card=cards[position],cfg=getLock();if(!card||!cfg?.active||cfg.invalid)return;
 try{
  const nonce=makePlayTicket(cfg.profile,card);
  try{localStorage.setItem('tama-all:kids-last-title:'+cfg.profile,card.id);}catch{}
  const to=new URL(card.model==='mylab'?'my-lab/native/':['pix','pixparty'].includes(card.model)?'tests/pix/':'./',root);
  to.searchParams.set('kids-play',nonce);if(['pix','pixparty'].includes(card.model))to.searchParams.set('model',card.model);
  location.replace(to);
 }catch(e){showError('shelfStatus',e);}
};
$('setupForm').onsubmit=async e=>{
 e.preventDefault();
 const form=e.currentTarget,button=form.querySelector('button[type=submit]');button.disabled=true;
 try{
  await navigator.storage?.persist?.().catch(()=>false);
  const pin=$('setPin').value;if(pin!==$('confirmPin').value)throw Error('The PINs don’t match.');
  const ids=new FormData(form).getAll('games');
  const lab=$('labFile').files[0],extra=[];
  const prior=getLock();
  if(lab){
   if(lab.size!==16777216)throw Error('Choose a 16 MiB My Lab firmware file.');
   const rom=await lab.arrayBuffer(),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',rom)),b=>b.toString(16).padStart(2,'0')).join('');
   extra.push({id:'mylab:'+hash,hash,model:'mylab',name:lab.name,rom,bytes:rom.byteLength,added:Date.now()});
  }else if(prior?.profile){
   const old=(await readKidShelf(prior.profile,{withPreviews:false})).find(c=>c.model==='mylab');
   if(old){const {permittedKidRom}=await import('./kid-store.mjs');const saved=await permittedKidRom(prior.profile,old.id,old.model);if(saved)extra.push(saved);}
  }
  if(!ids.length&&!extra.length)throw Error('Pick at least one game first.');
  const result=await createLock(pin,{rtc:$('rtc').checked,sound:$('kidSound').checked},localStorage);
  await setKidShelf(result.config.profile,ids,{extra});
  queued={rtc:$('rtc').checked,sound:$('kidSound').checked};$('recoveryCode').textContent=result.recovery;$('recoverySetup').hidden=false;
  $('setupForm').hidden=true;$('setPin').value=$('confirmPin').value='';$('setupStatus').textContent='';$('startKids').focus();
 }catch(e){showError('setupStatus',e);}
 finally{button.disabled=false;}
};
async function waitForLockedOfflineShell(){
 if(!('serviceWorker' in navigator)||!('caches' in window))throw Error('Use an Android browser that supports the offline app before turning on Kids Mode.');
 const stop=Date.now()+8000, worker=new URL('../sw.js',location.href);
 await navigator.serviceWorker.register(worker.href);
 while(Date.now()<stop){
  if(await caches.has('tama-all-shell-public-r25')){
   const c=await caches.open('tama-all-shell-public-r25');
   const paths=['../index.html','route-guard.js','./','shelf.mjs','../tests/pix/','../my-lab/native/'];
   const whole=await Promise.all(paths.map(p=>c.match(new URL(p,location.href),{ignoreSearch:true})));
   if(whole.every(Boolean))return;
  }
  await new Promise(r=>setTimeout(r,125));
 }
 throw Error('The offline app is not ready. Keep this tab online and try again.');
}
$('startKids').onclick=async()=>{
 if(!queued)return;
 $('startKids').disabled=true;$('setupStatus').textContent='Getting the offline app ready…';
 try{
  await waitForLockedOfflineShell();
  enableKids(queued);queued=null;$('recoveryCode').textContent='';$('recoverySetup').hidden=true;await show();$('play').focus();
 }catch(e){showError('setupStatus',e);}
 finally{$('startKids').disabled=false;}
};
$('openParents').onclick=()=>{$('unlockStatus').textContent='';$('parentDialog').showModal();$('unlockPin').focus();};
$('closeParents').onclick=()=>{$('unlockPin').value=$('recoverInput').value='';$('parentDialog').close();};
async function unlock(value,recovery=false){
 try{
  const r=await unlockKids(value,{recovery});
  if(r.ok){clearTicket();location.replace(root);return;}
  $('unlockStatus').textContent=r.kind==='cooldown'?'Wait '+r.seconds+' seconds, or use your recovery code.':r.kind==='busy'?'Checking…':'That '+(recovery?'recovery code':'PIN')+' was not accepted.';
 }catch(e){showError('unlockStatus',e);}
 finally{$('unlockPin').value=$('recoverInput').value='';}
}
$('unlockForm').onsubmit=e=>{e.preventDefault();void unlock($('unlockPin').value);};
$('recover').onclick=()=>void unlock($('recoverInput').value,true);
window.addEventListener('storage',e=>{if(e.key===LOCK_KEY)location.reload();});
if('serviceWorker'in navigator&&isSecureContext)void navigator.serviceWorker.register('../sw.js').catch(()=>{});
show().catch(e=>{showError($('shelf').hidden?'setupStatus':'shelfStatus',e);$('play').disabled=true;});
