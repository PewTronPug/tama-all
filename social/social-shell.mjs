// Presentation only: existing profile, privacy, verification and peer handlers
// keep ownership of their state and every explicit user decision.
export function panelForRoute(hash='',search=''){
 if(hash==='#yourProfile'||hash==='#profile')return 'profile';
 if(hash==='#socialSettings'||hash==='#settings')return 'settings';
 if(hash==='#friendList'||hash==='#friends'||hash.startsWith('#card='))return 'friends';
 if(hash==='#peerPanel'||hash==='#invite'||hash.startsWith('#friend=')||hash.startsWith('#paradise-ready='))return 'invite';
 const params=new URLSearchParams(search);
 return params.has('invite')||params.get('model')==='paradise'?'invite':'friends';
}
export function friendInput(value,parseFriendLink){
 if(typeof value!=='string')throw Error('Paste a friend link or card.');
 const s=value.trim();
 if(s.startsWith('#card='))return parseFriendLink(s);
 if(/^https?:\/\//i.test(s)){
  if(s.length>4096||/[\x00-\x20\x7f]/.test(s))throw Error('Invalid friend link.');
  const u=new URL(s);
  if(u.username||u.password||u.search||!(/\/social(?:\/index\.html|\/)?$/.test(u.pathname)))throw Error('Paste a Tama All friend link.');
  return parseFriendLink(u.hash);
 }
 if(/^[A-Za-z0-9_]{3,24}#[0-9]{4}$/.test(s))throw Error('Ask your friend for their share link. A name and tag alone are not a global lookup.');
 return s;
}
export function sharePreviewData(profile,{shareBio=false,avatar=false,top=false,showcase=false,card='',link=''}={},parseCard,parseFriendLink){
 if(!profile)return {name:null,bio:'',avatar:null,top:[],showcase:[],mode:'Create your profile',pending:false};
 const base={name:profile.username+'#'+profile.tag,bio:shareBio?profile.bio||'':'',avatar:null,top:[],showcase:[],mode:'Text card preview',pending:avatar||top||showcase};
 try{
  const parsed=card?parseCard(card):link?parseCard(parseFriendLink(new URL(link).hash)):null;
  if(parsed&&parsed.id===profile.id&&parsed.username===profile.username&&parsed.tag===profile.tag){
   return {name:base.name,bio:parsed.bio||'',avatar:parsed.avatar??null,top:parsed.top??[],showcase:parsed.showcase??[],mode:card?'Exact prepared card':'Exact friend link',pending:false};
  }
 }catch{}
 return base;
}
export function mountSocialShell(doc,win){
 const panels=[...doc.querySelectorAll('[data-social-panel]')],tabs=[...doc.querySelectorAll('[data-social-view]')];
 if(!panels.length)return;
 let active=null;
 function show(view,navigate=false){
  if(!panels.some(p=>p.dataset.socialPanel===view))view='friends';
  active=view;for(const p of panels)p.hidden=p.dataset.socialPanel!==view;
  for(const t of tabs)if(t.closest('.social-tabs'))t.setAttribute('aria-pressed',String(t.dataset.socialView===view));
  if(navigate){const id={friends:'friendList',profile:'yourProfile',invite:'peerPanel',settings:'socialSettings'}[view];
   win.history.replaceState(null,'',win.location.pathname+win.location.search+'#'+id);win.scrollTo({top:0,behavior:'auto'});}
 }
 const add=doc.getElementById('showAddFriend'),addPanel=doc.getElementById('addFriendPanel');
 function openAdd(){addPanel.hidden=false;add.setAttribute('aria-expanded','true');}
 function route(){const hash=win.location.hash;show(panelForRoute(hash,win.location.search));if(hash==='#friendList'||hash.startsWith('#card='))openAdd();}
 route();win.addEventListener('hashchange',route);
 for(const t of tabs)t.addEventListener('click',()=>show(t.dataset.socialView,true));
 add.addEventListener('click',()=>{const opening=addPanel.hidden;addPanel.hidden=!opening;add.setAttribute('aria-expanded',String(opening));if(opening)doc.getElementById('cardIn').focus();});
 doc.getElementById('editOwnProfile').addEventListener('click',()=>{doc.getElementById('editProfileDetails').open=true;doc.getElementById('username').focus();});
 doc.getElementById('editOwnPhoto').addEventListener('click',()=>{doc.getElementById('editProfileDetails').open=true;doc.getElementById('editMediaDetails').open=true;doc.getElementById('avatarFile').focus();});
 doc.getElementById('showShareOptions').addEventListener('click',()=>{const d=doc.getElementById('shareProfileDetails');d.open=true;d.scrollIntoView({block:'start'});});
 if(typeof win.MutationObserver==='function'){
  const wake=doc.getElementById('wakeReviewPanel'),incoming=doc.getElementById('incomingPanel'),profile=doc.getElementById('profilePreview');
  const observer=new win.MutationObserver(()=>{if([wake,incoming,profile].some(n=>n&&!n.hidden)&&active!=='invite')show('invite');});
  for(const p of [wake,incoming,profile])if(p)observer.observe(p,{attributes:true,attributeFilter:['hidden']});
 }
 return {show,active:()=>active};
}
if(typeof document!=='undefined')mountSocialShell(document,window);
