export function initMeetsTabs(root,{keepBaby=async()=>{throw Error('Baby transfer is unavailable.');}}={}){
 const tabs=[...root.querySelectorAll('[data-meets-tab]')];
 const byName=name=>tabs.find(t=>t.dataset.meetsTab===name);
 const mount=root.querySelector('#meetsTrialMount');
 const live=root.querySelector('#meetsLivePanel'),star=root.querySelector('#meetsTrialPanel');
 let selected='live',frame=null;
 function pick(name,{focus=false,scroll=false}={}){
  if(!byName(name))return;
  selected=name;
  for(const tab of tabs){
   const active=tab.dataset.meetsTab===name;
   tab.setAttribute('aria-selected',String(active));
   tab.tabIndex=active?0:-1;
  }
  live.hidden=name!=='live';star.hidden=name!=='star';
  if(name==='star' && !frame){
   frame=document.createElement('iframe');
   frame.title='Star Trial: disposable Meets / On copy';
   frame.src='./experiments/meets-star/studio/?embedded=1';
   frame.loading='eager';
   frame.addEventListener('load',notify);
   mount.replaceChildren(frame);
  }
  notify();
  if(scroll)root.scrollIntoView({block:'start',behavior:'auto'});
  if(focus)byName(name).focus({preventScroll:true});
 }
 function notify(){
  frame?.contentWindow?.postMessage({type:'tama-star-tab',visible:selected==='star'&&!root.hidden},location.origin);
 }
 function clear(){
  if(frame)mount.replaceChildren();
  frame=null;
  pick('live');
 }
 for(const tab of tabs){
  tab.onclick=()=>pick(tab.dataset.meetsTab);
  tab.addEventListener('keydown',e=>{
   const idx=tabs.indexOf(tab);
   const next={
    ArrowLeft:tabs[(idx+tabs.length-1)%tabs.length],ArrowRight:tabs[(idx+1)%tabs.length],
    Home:tabs[0],End:tabs.at(-1)
   }[e.key];
   if(next){e.preventDefault();pick(next.dataset.meetsTab,{focus:true});}
  });
 }
 let transferPending=false;
 window.addEventListener('message',e=>{
  if(!frame||e.origin!==location.origin||e.source!==frame.contentWindow)return;
  if(e.data?.type==='tama-star-height'){
   const height=e.data.height;
   if(Number.isFinite(height))frame.style.height=Math.round(Math.min(2200,Math.max(580,height)))+'px';
   return;
  }
  if(e.data?.type!=='tama-star-keep-baby'||transferPending||selected!=='star'||root.hidden)return;
  const currentFrame=frame, status=root.querySelector('#starTransferStatus');
  status.hidden=false;status.textContent='Checking the baby in a separate main emulator…';
  transferPending=true;
  void keepBaby(e.data,()=>frame===currentFrame&&!root.hidden).then(name=>{
   status.textContent='Added '+name+' as a new game slot. Your parent save was not changed.';
   currentFrame.contentWindow?.postMessage({type:'tama-star-keep-result',ok:true,text:status.textContent},location.origin);
  }).catch(error=>{
   status.textContent=error.message||String(error);
   currentFrame.contentWindow?.postMessage({type:'tama-star-keep-result',ok:false,text:status.textContent},location.origin);
  }).finally(()=>{transferPending=false;});
 });
 return {pick,clear};
}
