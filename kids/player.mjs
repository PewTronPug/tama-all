import {modelInfo,saveKidPreview} from './kid-store.mjs';
export function mountKidPlayer(play,{statusTarget,host,canvas,getActive,save,home,ready=()=>true,enableSound,soundReady=()=>false}){
 const bar=document.createElement('div');bar.className='kids-play-bar';
 const back=document.createElement('button');back.type='button';back.id='kidsHome';back.textContent='⌂  Home';
 const name=document.createElement('strong');name.textContent=modelInfo(play.model)?.[0]||'Tama';
 const full=document.createElement('button');full.type='button';full.id='kidsFullscreen';full.textContent='⛶';full.setAttribute('aria-label','Enter full screen');
 const note=document.createElement('p');note.className='kids-play-note';note.id='kidsPlayStatus';note.setAttribute('role','status');
 const sound=document.createElement('button');sound.type='button';sound.id='kidsSoundStart';sound.textContent='Turn on sound';sound.hidden=true;
 bar.append(back,name,full,sound,note);host.prepend(bar);
 const syncSound=()=>{sound.hidden=!play.sound||!enableSound||soundReady();};
 sound.onclick=()=>{
  // Start the audio context in the button's trusted click, before any await.
  if(!play.sound||!enableSound)return;
  void Promise.resolve(enableSound()).then(syncSound,syncSound);
 };
 syncSound();document.addEventListener('visibilitychange',()=>queueMicrotask(syncSound));
 window.addEventListener('pageshow',syncSound);

 const returnToShelf=()=>{sessionStorage.removeItem('tama-all:kids-play:v1');location.replace(home);};
 const show=(message)=>{note.textContent=message;};
 function syncFull(){full.hidden=!!document.fullscreenElement||matchMedia('(display-mode: fullscreen)').matches||!document.documentElement.requestFullscreen;}
 function setSaving(on){back.disabled=on;}
 syncFull();document.addEventListener('fullscreenchange',syncFull);
 full.onclick=async()=>{try{await document.documentElement.requestFullscreen();}catch{show('Install Tama Kids for full-screen play.');}};
 back.onclick=async()=>{
  if(back.disabled)return;
  if(!getActive()){returnToShelf();return;}
  setSaving(true);show('Saving your Tama…');
  try{
   if(!ready())throw Error('Still playing. Try Home again.');
   const saved=await save();if(!saved)throw Error('Couldn’t save. Try Home again.');
   await saveKidPreview(play.profile,play.id,canvas,{nativeDurable:play.model==='mylab',expectedRevision:saved?.revision}).catch(()=>{});
   returnToShelf();
  }catch(e){show(e.message||'Couldn’t save. Try Home again.');setSaving(false);}
 };
 if(statusTarget){
  const observed=new MutationObserver(()=>{
   const t=statusTarget.textContent;
   if(t.includes('FAILED'))show('This Tama couldn’t open. Go Home and ask a parent.');
   else if(t.includes('RUNNING'))show('');
  });observed.observe(statusTarget,{childList:true,characterData:true,subtree:true});
 }
 return {show,back,returnToShelf,syncSound};
}
