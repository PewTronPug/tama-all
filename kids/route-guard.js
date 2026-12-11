/* Applied to every adult/emulator entry before its markup is shown. */
(()=>{
 const base=new URL('../',document.currentScript.src);
 const draft={base:base.href,play:null,locked:false,redirect:false};
 window.TamaKidsRoute=draft;
 const go=()=>{if(draft.redirect)return;draft.redirect=true;document.documentElement.hidden=true;location.replace(new URL('kids/',base));};
 const adultTab=()=>{
  const check=()=>{
   try{const v=localStorage.getItem('tama-all:kids-lock:v1');if(v!==null&&JSON.parse(v)?.active!==false)go();}catch{go();}
  };
  window.addEventListener('storage',event=>{if(event.key==='tama-all:kids-lock:v1')check();});
  window.addEventListener('focus',check);
  window.addEventListener('pageshow',check);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check();});
 };
 try{
  // Avoid looping if an installed browser denies localStorage. Adult Mode is
  // only shown without a lock record; storage errors fall back to locked help.
  const raw=localStorage.getItem('tama-all:kids-lock:v1');
  if(raw===null){adultTab();return;}
  let c;try{c=JSON.parse(raw);}catch{go();return;}
  if(!c||c.active!==false&&c.active!==true){go();return;}
  if(!c.active){adultTab();return;}
  draft.locked=true;
  const params=new URLSearchParams(location.search);
  const token=params.get('kids-play');
  let ticket;try{ticket=JSON.parse(sessionStorage.getItem('tama-all:kids-play:v1')??'null');}catch{}
  const root=location.pathname===base.pathname||location.pathname===base.pathname+'index.html';
  const pix=location.pathname===base.pathname+'tests/pix/'||location.pathname===base.pathname+'tests/pix/index.html';
  const lab=location.pathname===base.pathname+'my-lab/native/'||location.pathname===base.pathname+'my-lab/native/index.html';
  if(!/^[a-f0-9]{36}$/.test(token??'')||ticket?.nonce!==token||ticket?.profile!==c.profile||
    !/^[a-f0-9]{24}$/.test(c.profile??'')||typeof ticket?.id!=='string'||
    (pix?!['pix','pixparty'].includes(ticket.model):lab?ticket.model!=='mylab':!root||!['paradise','idl','fouru','on','ps','id','fouruplus','pluscolor','p1','p2','tamago','friends'].includes(ticket.model))){go();return;}
  draft.play=Object.freeze({id:ticket.id,model:ticket.model,profile:c.profile,rtc:c.rtc===true,sound:c.sound===true});
  document.documentElement.classList.add('tama-kids-player');
  window.addEventListener('storage',event=>{
    if(event.key!=='tama-all:kids-lock:v1')return;
    try{if(!JSON.parse(event.newValue)?.active)go();}catch{go();}
  });
 }catch{go();}
})();
