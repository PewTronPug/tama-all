import {assetManifest,assetFor,localAssetURL} from './asset-manifest.mjs';

const node=(doc,tag,value)=>{const n=doc.createElement(tag);if(value)n.textContent=value;return n;};
const categoryNames={atelier:'Atelier rooms',craft:'Craft templates','lab-item':'Lab gifts',
 'station-pack':'Station packs','station-drop':'Station drops','touch-card':'Touch Cards',
 'park':'Destinations',preset:'Station items',design:'Designs',pierce:'Deco Pierces',
 market:'Shop items','stock-card':'Original Card References',reference:'Archive',figure:'Gotchi Figures',catalog:'Kiosk rewards',card:'TamaSma Cards',
 item:'Studio items',hardware:'Hardware photos'};
const key=a=>a.kind+':'+a.id;
export function assetPreview(root,{device,name,archive=false}){
 const doc=root.ownerDocument,manifest=assetManifest[device];
 const section=node(doc,'section'),head=node(doc,'header'),caption=node(doc,'div'),label=node(doc,'label'),
   select=node(doc,'select'),result=node(doc,'div'),icon=node(doc,'img'),filter=node(doc,'select'),
   search=node(doc,'input'),availability=node(doc,'select'),count=node(doc,'p'),toolbar=node(doc,'div'),gallery=node(doc,'div');
 section.className='companion-reference';section.setAttribute('aria-label','Reference imagery');
 head.className='companion-reference-head';toolbar.className='companion-reference-controls';
 icon.src=localAssetURL(device,manifest.deviceIcon);icon.alt='';icon.width=44;icon.height=44;
 icon.addEventListener('error',()=>icon.remove(),{once:true});
 caption.append(node(doc,'h3',archive?'Archive reference':'Catalog and artwork'),node(doc,'p',name+' device icon'));
 head.append(icon,caption);
 function field(title,input){input.setAttribute('aria-label',title);const l=node(doc,'label');l.append(node(doc,'span',title),input);return l;}
 function option(value,label){const x=node(doc,'option',label);x.value=value;return x;}
 function link(title,url){const a=node(doc,'a',title);a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';return a;}
 search.type='search';search.maxLength=70;search.autocomplete='off';
 filter.append(option('all','All categories'),...[...new Set(manifest.items.map(x=>x.kind))].map(k=>option(k,categoryNames[k]??k)));
 availability.append(option('all','Any artwork status'),option('offline','Available offline'),option('online','Online references'),option('missing','No confirmed image'));
 count.className='companion-reference-count';count.setAttribute('role','status');
 toolbar.append(field('Search the catalog',search),field('Category',filter),field('Artwork',availability));
 const selectLabel=archive?'Reference':'Item or pack to preview';select.setAttribute('aria-label',selectLabel);label.append(node(doc,'span',selectLabel),select);
 result.setAttribute('aria-live','polite');result.className='companion-reference-result';
 gallery.className='companion-reference-gallery';gallery.setAttribute('aria-label','Available local artwork');
 function artwork(a,eager=false){
  const img=node(doc,'img');img.alt=a.art.alt;img.width=a.art.width;img.height=a.art.height;
  if(!eager)img.loading='lazy';img.decoding='async';img.src=localAssetURL(device,a.path);return img;
 }
 function credits(a){
  const credits=node(doc,'p',a.art.credit+' · ');
  credits.append(link(a.art.license,a.art.licenseURL),doc.createTextNode(' · '),link('Original photo',a.art.url),doc.createTextNode(' · '+a.art.changes));return credits;
 }
 function disclosure(title,body,className=''){
  const wrap=node(doc,'div'),control=node(doc,'button',title);
  wrap.className=className;control.type='button';control.setAttribute('aria-expanded','false');body.hidden=true;
  control.addEventListener('click',()=>{body.hidden=!body.hidden;control.setAttribute('aria-expanded',String(!body.hidden));});
  wrap.append(control,body);return wrap;
 }
 const sourceBody=node(doc,'div');
 const sourceList=node(doc,'ul');for(const x of manifest.sources){const li=node(doc,'li');li.append(link(x.title,x.url));sourceList.append(li);}
 sourceBody.append(node(doc,'p','These links open outside Tama All. No images are loaded from them.'),sourceList);
 const sources=disclosure('Browse source references',sourceBody,'companion-reference-sources');
 let revision=0, rows=[],selected='';
 const paint=()=>{
  const turn=++revision,[kind,id]=(select.value??'').split(':'),a=assetFor(device,kind,id);
  selected=select.value??'';result.replaceChildren();
  if(!a){result.append(node(doc,'p','No matches. Try another category or search term.'));return;}
  const title=node(doc,'strong',a.title), badge=node(doc,'span',a.art?(a.kind==='hardware'?'Hardware photo':'Local artwork'):a.reference?'Online reference':'Local catalog entry');
  badge.className='companion-badge';result.append(title,badge);
  const missing=()=>{
   if(turn!==revision)return;
   const group=disclosure('Asset Needed',node(doc,'code',a.path),'companion-reference-missing');
   result.append(group);
  };
  if(a.art){
   const picture=artwork(a);picture.addEventListener('error',()=>{if(turn===revision){picture.remove();missing();}},{once:true});
   result.append(picture,credits(a));return;
  }
  if(a.reference){result.append(node(doc,'p','The original reference is available online. No offline copy is approved.'),link(a.reference.title,a.reference.url));}
  else result.append(node(doc,'p','No verified artwork is bundled for this entry.'));
  missing();
 };
 function redraw(target=selected){
  const term=search.value.trim().toLocaleLowerCase();
  const matchArt=x=>availability.value==='all'||availability.value===(x.art?'offline':x.reference?'online':'missing');
  rows=manifest.items.filter(x=>matchArt(x)&&(filter.value==='all'||x.kind===filter.value)&&(!term||
   [x.title,x.kind,categoryNames[x.kind]??x.kind].some(s=>s.toLocaleLowerCase().includes(term))));
  count.textContent=rows.length+' '+(rows.length===1?'result':'results');
  select.replaceChildren(...rows.map(a=>option(key(a),a.title)));select.disabled=!rows.length;
  if(rows.some(a=>key(a)===target))select.value=target;
  else if(rows.length)select.value=key(rows[0]);
  gallery.replaceChildren();gallery.hidden=true;
  for(const a of rows.filter(x=>x.art&&localAssetURL(device,x.path))){
   gallery.hidden=false;
   const tile=node(doc,'button');tile.type='button';tile.className='companion-reference-tile';
   const img=artwork(a,true);img.addEventListener('error',()=>{tile.remove();gallery.hidden=!gallery.children.length;},{once:true});
   tile.append(img,node(doc,'span',a.title));
   tile.addEventListener('click',()=>{select.value=key(a);paint();});
   gallery.append(tile);
  }
  paint();
 }
 select.addEventListener('change',paint);search.addEventListener('input',()=>redraw());filter.addEventListener('change',()=>redraw());availability.addEventListener('change',()=>redraw());
 section.append(head,toolbar,count,gallery,label,result,sources);root.append(section);redraw();
 return (kind,id)=>{
  const a=assetFor(device,kind,id);if(!a)return;
  if(!rows.some(r=>key(r)===key(a))){search.value='';filter.value='all';availability.value='all';redraw(key(a));}
  else {select.value=key(a);paint();}
 };
}
