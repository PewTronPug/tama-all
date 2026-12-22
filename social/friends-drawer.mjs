// Home-screen drawer for the existing local Friends ledger. No guest writes,
// network requests, presence guessing, or automatic invitation dispatch.
export const friendIdOK=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id);
export function drawerFriends(state,query=''){
 const q=String(query).trim().toLowerCase();
 return Object.values(state?.friends??{}).filter(f=>f&&friendIdOK(f.id)&&f.id!==state?.profile?.id&&!Object.hasOwn(state?.blocked??{},f.id)&&typeof f.username==='string'&&typeof f.tag==='string'&&(!q||(f.username+'#'+f.tag).toLowerCase().includes(q))).sort((a,b)=>Number(b.favorite===true)-Number(a.favorite===true)||a.username.localeCompare(b.username)||a.tag.localeCompare(b.tag)||a.id.localeCompare(b.id));
}
export function drawerInviteFriend(fragment){
 const id=typeof fragment==='string'&&fragment.startsWith('#friend=')?fragment.slice(8):null;
 return friendIdOK(id)?id:null;
}
export function mountFriendsDrawer(link,{allowed,read,readAvatar,win=window,doc=document}){
 if(!link||!allowed()||typeof win.HTMLDialogElement!=='function'||typeof doc.createElement('dialog').showModal!=='function')return;
 const href=link.href,el=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
 const drawer=el('dialog','tama-friends-drawer');drawer.setAttribute('aria-label','Friends and profile');drawer.id='tamaFriendsDrawer';
 const bar=el('div','tama-friends-top'),head=el('h2','','Friends'),close=el('button','tama-friends-close','✕');close.type='button';close.setAttribute('aria-label','Close friends');bar.append(head,close);
 const profile=el('div','tama-friends-profile'),actions=el('div','tama-friends-actions'),manage=el('a','','My profile'),add=el('a','','Add friend');
 for(const [a,hash] of [[manage,'#yourProfile'],[add,'#friendList']]){a.href=href+hash;a.target='_blank';a.rel='noopener noreferrer';}actions.append(manage,add);
 const search=el('input','tama-friends-search');search.type='search';search.placeholder='Search friends';search.setAttribute('aria-label','Search friends');
 const title=el('h3','','Your friends'),list=el('div','tama-friends-list'),status=el('p','tama-friends-status');status.setAttribute('role','status');
 drawer.append(bar,profile,actions,search,title,list,status);doc.body.append(drawer);
 const handle=el('button','tama-friends-handle','Friends');handle.type='button';handle.setAttribute('aria-label','Swipe left or tap to open friends');handle.setAttribute('aria-controls',drawer.id);doc.body.append(handle);
 link.setAttribute('aria-haspopup','dialog');link.setAttribute('aria-controls',drawer.id);
 let generation=0,state=null,avatarURL=null,closing=false,timer=0,returnFocus,channel;
 const clear=()=>{state=null;list.replaceChildren();profile.replaceChildren();if(avatarURL)win.URL.revokeObjectURL(avatarURL);avatarURL=null;};
 const owns=t=>allowed()&&drawer.open&&!closing&&t===generation;
 function avatar(name,src){const box=el('span','tama-friends-avatar',String(name??'?').slice(0,1).toUpperCase());if(src){const img=el('img');img.alt='';img.src=src;img.addEventListener('error',()=>img.remove(),{once:true});box.append(img);}return box;}
 function render(){
  list.replaceChildren();if(!state||!allowed())return;
  const rows=drawerFriends(state,search.value);title.textContent='Your friends · '+drawerFriends(state).length;
  if(!rows.length){list.append(el('p','tama-friends-empty',search.value?'No matching friends.':'No friends yet. Add a friend using their share link.'));return;}
  for(const f of rows){
   const row=el('div','tama-friends-row'),who=el('div','tama-friends-who'),name=el('strong','',f.username+'#'+f.tag),sub=el('span','',f.favorite?'Favorite · saved friend':'Saved friend');
   const image=typeof f.avatar==='string'&&f.avatar.length<=45000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(f.avatar)?f.avatar:null;
   who.append(name,sub);row.append(avatar(f.username,image),who);
   const invite=el('a','tama-friends-invite',f.playdates===true?'Invite':'Manage');invite.href=href+(f.playdates===true?'#friend='+f.id:'#friendList');invite.target='_blank';invite.rel='noopener noreferrer';invite.setAttribute('aria-label',(f.playdates===true?'Review playdate invitation for ':'Manage ')+f.username);row.append(invite);list.append(row);
  }
 }
 async function refresh(){
  if(!drawer.open||closing||!allowed())return;
  const t=++generation;clear();status.textContent='Loading friends…';
  try{
   const data=await read({owns:()=>owns(t)});if(!owns(t))return;state=data;
   const p=data?.profile,info=el('div','tama-friends-who');info.append(el('strong','',p?p.username+'#'+p.tag:'Create your profile'),el('span','',p?'Local profile':'Set your name and photo'));
   const av=avatar(p?.username);profile.append(av,info);render();status.textContent='Saved friends are not a live online list.';
   if(p&&readAvatar)try{const media=await readAvatar('avatar');if(owns(t)&&state?.profile?.id===p.id&&media?.media?.blob instanceof win.Blob){avatarURL=win.URL.createObjectURL(media.media.blob);av.replaceWith(avatar(p.username,avatarURL));}}catch{}
  }catch{if(owns(t))status.textContent='Friends could not be loaded. Open My profile to try again.';}
 }
 function open(){
  if(!allowed())return;clearTimeout(timer);closing=false;
  returnFocus=doc.activeElement;
  if(!drawer.open)drawer.showModal();drawer.classList.remove('is-closing');search.value='';drawer.classList.add('is-open');link.setAttribute('aria-expanded','true');close.focus();void refresh();
 }
 function finish(){clearTimeout(timer);closing=false;if(drawer.open)drawer.close();drawer.classList.remove('is-open','is-closing');link.setAttribute('aria-expanded','false');clear();if(allowed())returnFocus?.focus?.();}
 function dismiss(immediate=false){
  generation++;if(!drawer.open){clear();return;}closing=true;drawer.classList.add('is-closing');drawer.classList.remove('is-open');
  if(immediate||win.matchMedia?.('(prefers-reduced-motion: reduce)').matches)finish();else timer=win.setTimeout(finish,220);
 }
 function revoke(){dismiss(true);handle.hidden=true;link.hidden=true;link.style.display='none';}
 function swipe(node,opening){let start=null;node.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'||e.isPrimary===false)return;start={id:e.pointerId,x:e.clientX,y:e.clientY};try{node.setPointerCapture(e.pointerId);}catch{}});node.addEventListener('pointercancel',()=>start=null);node.addEventListener('pointerup',e=>{if(!start||start.id!==e.pointerId)return;const dx=e.clientX-start.x,dy=e.clientY-start.y;start=null;if(Math.abs(dy)<40&&(opening?dx< -35:dx>35)){if(opening){if(!drawer.open)open();}else dismiss();}});}
 swipe(handle,true);swipe(bar,false);
 link.addEventListener('click',event=>{if(!allowed()){event.preventDefault();revoke();return;}event.preventDefault();open();});handle.addEventListener('click',()=>{if(!drawer.open)open();});close.addEventListener('click',()=>dismiss());
 drawer.addEventListener('cancel',e=>{e.preventDefault();dismiss();});drawer.addEventListener('click',e=>{if(e.target===drawer){const r=drawer.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss();}});
 search.addEventListener('input',render);
 const update=()=>{if(!allowed()){revoke();return;}handle.hidden=Boolean(doc.getElementById('home')?.hidden??true);if(drawer.open&&!closing)void refresh();};
 const storage=e=>{if(e.key==='tama-all:kids-lock:v1'||e.key===null){let denied=false;try{denied=e.key===null||e.newValue!==null&&JSON.parse(e.newValue)?.active!==false;}catch{denied=true;}if(denied){revoke();return;}update();}};
 win.addEventListener('storage',storage);win.addEventListener('focus',update);win.addEventListener('tama-social-policy-changed',update);win.addEventListener('pagehide',()=>{dismiss(true);channel?.close();});
 if(typeof win.BroadcastChannel==='function')try{channel=new win.BroadcastChannel('tama-social-policy-v1');channel.onmessage=update;}catch{}
 const home=doc.getElementById('home');if(home&&typeof win.MutationObserver==='function')new win.MutationObserver(()=>{handle.hidden=home.hidden||!allowed();}).observe(home,{attributes:true,attributeFilter:['hidden']});
 handle.hidden=Boolean(home?.hidden??true);link.setAttribute('aria-expanded','false');
 return {open,dismiss};
}
