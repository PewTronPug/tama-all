const freeze=xs=>Object.freeze(xs.map(Object.freeze));
export const visits=freeze([
 {id:'blossom-walk',season:'spring',title:'Blossom Walk',gift:'Petal Ribbon'},
 {id:'firefly-pier',season:'summer',title:'Firefly Pier',gift:'Lantern Pudding'},
 {id:'maple-market',season:'autumn',title:'Maple Market',gift:'Acorn Pin'},
 {id:'snow-globe-plaza',season:'winter',title:'Snow Globe Plaza',gift:'Frost Cushion'}
]);
const presets=freeze([
 {title:'Petal Ribbon',kind:'accessory',season:'spring'},
 {title:'Lantern Pudding',kind:'snack',season:'summer'},
 {title:'Garden Toast',kind:'meal',season:'spring'},
 {title:'Acorn Pin',kind:'accessory',season:'autumn'},
 {title:'Maple Tiles',kind:'wallpaper',season:'autumn'},
 {title:'Frost Cushion',kind:'toy',season:'winter'},
 {title:'Ice Step',kind:'game',season:'winter'}
]);
const seasons=visits.map(x=>x.season), kinds=[...new Set(presets.map(x=>x.kind))];
export function stationPresetList(season='all',kind='all'){
 if(season!=='all'&&!seasons.includes(season))throw Error('Unknown Station season.');
 if(kind!=='all'&&!kinds.includes(kind))throw Error('Unknown Station category.');
 return Object.freeze(presets.filter(r=>(season==='all'||season===r.season)&&(kind==='all'||kind===r.kind)));
}
export function simulateVisit(id){
 const r=visits.find(x=>x.id===id);
 if(!r)throw Error('Unknown App Park destination.');
 return Object.freeze({...r,mode:'simulation',status:'preview-only'});
}
export function parkPostcard(id){
 const r=simulateVisit(id);return {type:'park-postcard',id:r.id};
}
export function validateParkBackup(data){
 if(data.slot!==null)throw Error('App Park has no Companion cartridge slot.');
 const seen=new Set();
 for(const x of data.designs){
  if(!x||Object.keys(x).sort().join()!=='id,type'||x.type!=='park-postcard'||seen.has(x.id))
   throw Error('Invalid or duplicate local App Park postcard.');
  parkPostcard(x.id);seen.add(x.id);
 }
}
export function mountStationPreview(root,{onPreview=()=>{},saved=[],onSave,showReference=()=>{}}={}){
 const d=root.ownerDocument, el=(tag,text)=>{const x=d.createElement(tag);if(text)x.textContent=text;return x;};
 const wrap=el('section'), status=el('p');status.setAttribute('role','status');
 function select(label,options){const field=el('label',label+' '),s=el('select');for(const [id,name] of options){const o=el('option',name);o.value=id;s.append(o);}field.append(s);return [field,s];}
 const [fl,park]=select('Destination',visits.map(x=>[x.id,x.title]));
 const art=()=>showReference('park',park.value);park.addEventListener('change',art);art();
 const [sl,season]=select('Preset season',['all',...seasons].map(x=>[x,x]));
 const [kl,kind]=select('Preset category',['all',...kinds].map(x=>[x,x]));
 const b=el('button','Preview visit'), list=el('ul');b.type='button';
 const card=el('div');card.className='companion-park-card';card.hidden=true;
 const caption=el('p'), save=el('button','Save local postcard');save.type='button';
 let active=null;
 card.append(caption);if(onSave)card.append(save);
 save.addEventListener('click',()=>{if(active&&!save.disabled)onSave?.(parkPostcard(active.id));});
 park.addEventListener('change',()=>{card.hidden=true;active=null;status.textContent='';});
 function show(){const rows=stationPresetList(season.value,kind.value);list.replaceChildren(...(rows.length?rows.map(x=>el('li',x.title+' · '+x.kind)):[el('li','No matching presets.')]));}
 season.addEventListener('change',show);kind.addEventListener('change',show);
 b.addEventListener('click',async()=>{
  const r=active=simulateVisit(park.value);
  card.hidden=false;card.dataset.season=r.season;
  caption.textContent=r.title+' · '+r.season+' postcard';
  save.disabled=true;
  status.textContent=r.title+' · '+r.gift+' preview (not installed).';
  await onPreview(r);if(active===r)save.disabled=saved.includes(r.id);
 });
 wrap.append(el('h3','Meets Station / App Park'),
  el('p','Simulated / Local. Original seasonal previews, not historical download files. No BLE or game changes. Existing Meets Studio install tools stay separate.'),fl,b,status,card,el('h4','Preset gallery'),sl,kl,list);
 if(onSave){
  wrap.append(el('h4','Local postcard album'),...(saved.length?saved.map(id=>el('p','Saved postcard: '+simulateVisit(id).title)):[el('p','No local postcards saved yet.')]));
 }
 root.append(wrap);show();return ()=>wrap.remove();
}
export function appendStudioStation(root){
 if(!root||root.querySelector('[data-companion-station]'))return;
 const wrap=root.ownerDocument.createElement('details'),label=root.ownerDocument.createElement('summary');
 wrap.setAttribute('data-companion-station','');wrap.className='companion-panel';label.textContent='Station / App Park · Simulated';
 wrap.append(label);mountStationPreview(wrap);root.append(wrap);
}
