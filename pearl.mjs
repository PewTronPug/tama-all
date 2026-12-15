import {readFrame,FRAME_EVENT} from './pearl-last-frame.mjs?v=crisp15';
const aperture=Object.freeze({"pix":[30.3,30.72,36.44,32.84],"id":[35.38,34.96,26.91,27.54],"p1":[34.96,43.22,27.75,25.64],"fouruplus":[33.05,36.02,33.05,30.3],"pixparty":[29.45,30.93,36.23,32.42],"paradise":[25.64,30.72,33.9,33.69],"ps":[31.57,32.42,35.38,35.17],"idl":[31.36,33.05,33.69,32.63],"smart":[31.14,31.99,36.02,31.36],"p2":[34.75,42.16,29.03,26.27],"tamago":[29.03,34.32,37.71,31.57],"pluscolor":[31.14,33.69,33.26,31.99],"on":[31.36,31.57,35.59,36.02],"fouru":[30.51,34.11,32.2,32.42],"mylab":[30.93,33.05,32.63,31.57],"friends":[30.51,34.53,37.71,31.78]});
function frameLayer(host,model){
 if(!host)return;
 let layer=host.querySelector('.pearl-last-frame');
 const box=aperture[model],frame=box&&readFrame(model);
 if(!frame){layer?.remove();return;}
 if(!layer){layer=document.createElement('span');layer.className='pearl-last-frame';layer.setAttribute('aria-hidden','true');host.prepend(layer);}
 const [x,y,w,h]=box;
 for(const [n,v] of Object.entries({left:x,top:y,width:w,height:h}))layer.style[n]=v+'%';
 layer.style.backgroundImage='url("'+frame+'")';
}
const field=document.querySelector('#pearl-search');
const grid=document.querySelector('#home .device-grid');
const tiles=[...grid.querySelectorAll('.device')];
const empty=document.querySelector('#pearl-no-results');
const dialog=document.querySelector('#pearl-device-detail');
const title=document.querySelector('#pearl-device-title');
const img=document.querySelector('#pearl-detail-image');
const artSlot=document.createElement('div');artSlot.className='pearl-detail-frame-slot';img.replaceWith(artSlot);artSlot.append(img);
const groupLabel=document.querySelector('#pearl-device-category');
const status=document.querySelector('#pearl-device-status');
const note=document.querySelector('#pearl-device-note');
const primary=document.querySelector('#pearl-detail-primary');
const setup=document.querySelector('#pearl-detail-setup');
const key=tile=>tile.dataset.model??(tile.id==='myLabTile'?'mylab':'pix');
const categories={
 'Classic':['p1','p2','tamago','friends'],
 'Color':['pluscolor','id','idl','ps','fouru','fouruplus','on','paradise'],
 'Touch':['smart','pix','pixparty','mylab']
};
const byName=new Map();
const label=tile=>tile.querySelector('strong')?.textContent??tile.textContent.trim();
const badge=tile=>(tile.querySelector('.collection-status')?.textContent??'').trim();
let selected=null, direct=false;
for (const [name,keys] of Object.entries(categories)){
 const section=document.createElement('section');section.className='pearl-catalog-shelf';
 const head=document.createElement('div');head.className='pearl-category-heading';
 const h=document.createElement('h2');h.id='pearl-category-'+name.toLowerCase();h.textContent=name;
 const count=document.createElement('span');count.className='pearl-category-count';head.append(h,count);
 section.setAttribute('aria-labelledby',h.id);
 const row=document.createElement('div');row.className='pearl-category-row';section.append(head,row);grid.append(section);
 const cards=keys.map(id=>tiles.find(tile=>key(tile)===id)).filter(Boolean);
 for(const tile of cards){tile.setAttribute('aria-haspopup','dialog');byName.set(tile,name);row.append(tile);}
 count.textContent=String(cards.length);
}
grid.classList.add('pearl-catalog');
const normalize=text=>text.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function filter(){
 const q=normalize(field.value);let count=0;
 for(const tile of tiles){
  const catalog=normalize([label(tile),key(tile),byName.get(tile),badge(tile),tile.querySelector('.care-badge')?.textContent].filter(Boolean).join(' '));
  const keep=!q||q.split(' ').every(part=>catalog.includes(part));
  tile.classList.toggle('pearl-filtered',!keep);count+=Number(keep);
 }
 for(const shelf of grid.querySelectorAll('.pearl-catalog-shelf')){
  const visible=shelf.querySelectorAll('.device:not(.pearl-filtered)').length;
  shelf.hidden=!visible;const counter=shelf.querySelector('.pearl-category-count');if(counter.textContent!==String(visible))counter.textContent=String(visible);
 }
 empty.hidden=count>0;
}
function details(){
 if(!selected)return;
 const state=badge(selected), count=Number(state.match(/^([0-9]+) ROM/i)?.[1]??0);
 const special=['pix','pixparty','mylab'].includes(key(selected));
 status.textContent=state?state.replaceAll('NO ROM YET','No firmware yet').replaceAll('CHECKPOINT','Checkpoint available'):'Firmware status not available here';
 setup.hidden=special||!count;
 if(special){
  primary.textContent=key(selected)==='mylab'?'Open My Lab':count?'Open player to play or resume':'Open setup';
  note.textContent='This device opens its own workspace for firmware and saves.';
 }else if(count){
  primary.textContent=count===1?(/CHECKPOINT/i.test(state)?'Resume':'Play'):'Choose firmware to play';
  note.textContent=count===1?'Uses the firmware already in this browser.':'Choose which of your local firmware files to play.';
 }else{
  primary.textContent='Open setup';
  note.textContent='Add your firmware here to play. Firmware and saves stay in this browser.';
 }
}
function show(tile){
 selected=tile;title.textContent=label(tile);groupLabel.textContent=byName.get(tile)??'Device';
 const icon=tile.querySelector('img');if(icon)img.src=icon.getAttribute('src');else img.removeAttribute('src');
 frameLayer(artSlot,key(tile));details();dialog.showModal();primary.focus();
}
grid.addEventListener('click',event=>{
 const tile=event.target.closest('.device');if(!tile||direct||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
 if(event.button!==0)return;
 event.preventDefault();event.stopImmediatePropagation();show(tile);
},true);
function go(tile){
 direct=true;
 try{tile.click();}finally{direct=false;}
}
function open(play){
 const tile=selected;if(!tile)return;
 const device=key(tile);
 if(device==='pix'||device==='pixparty'||device==='mylab'){
  dialog.close('open');
  if(device==='pixparty'){location.assign('./tests/pix/?model=pixparty');return;}
  go(tile);return;
 }
 const event=new CustomEvent('tama:pearl-open',{cancelable:true,detail:{device,play:play&&/^1 ROM\b/i.test(badge(tile))}});
 if(!window.dispatchEvent(event))dialog.close('open');
 else note.textContent='The emulator did not load. Reload this page in Safari and try again.';
}
primary.addEventListener('click',()=>void open(true));
setup.addEventListener('click',()=>void open(false));
document.querySelector('#pearl-detail-close').addEventListener('click',()=>dialog.close('dismiss'));
dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close('dismiss');});
dialog.addEventListener('close',()=>{if(dialog.returnValue!=='open'&&selected?.isConnected)selected.focus({preventScroll:true});});
dialog.addEventListener('cancel',()=>{dialog.returnValue='dismiss';});
field.addEventListener('input',filter);
const updates=new MutationObserver(()=>{if(dialog.open)details();if(field.value)filter();});
updates.observe(grid,{childList:true,characterData:true,subtree:true});
filter();
function refreshFrames(model=null){
 for(const tile of tiles)if(!model||key(tile)===model)frameLayer(tile.querySelector('.device-art'),key(tile));
 if(dialog.open&&selected&&(!model||key(selected)===model))frameLayer(artSlot,key(selected));
}
window.addEventListener(FRAME_EVENT,e=>refreshFrames(e.detail?.model));
window.addEventListener('storage',e=>{if(!e.key||e.key.startsWith('tama-all:pearl-last-frame:v1:'))refreshFrames();});
window.addEventListener('pageshow',()=>refreshFrames());
refreshFrames();
const tints=[...document.querySelectorAll('[data-tint]')];
const setTint=name=>{
 if(!tints.some(button=>button.dataset.tint===name))return;
 document.body.dataset.pearlTint=name;
 for(const button of tints)button.setAttribute('aria-pressed',String(button.dataset.tint===name));
};
try{setTint(localStorage.getItem('tama-all-pearl-accent'));}catch{}
for(const button of tints)button.addEventListener('click',()=>{
 setTint(button.dataset.tint);
 try{localStorage.setItem('tama-all-pearl-accent',button.dataset.tint);}catch{}
});
