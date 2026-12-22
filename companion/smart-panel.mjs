import {smartStockCards} from './art-sources.mjs';
import {cards,drops,prepareCardChange,requireDrop,kinds,cardPreview} from './devices/smart.mjs';
export function drawSmart({showReference=()=>{},content,view,state,el,button,field,select,say,act,update,log,current,draw}){
 if(view==='Original Cards'){
  const card=select('Original TamaSma Card',smartStockCards.map(x=>[x.id,x.title]));
  const details=el('div',null,{class:'companion-reference-result','aria-live':'polite'});
  function show(){
   const chosen=smartStockCards.find(x=>x.id===card.value)??smartStockCards[0];
   const link=el('a','Photos and details on Bandai',{href:chosen.reference.url,target:'_blank',rel:'noopener noreferrer'});
   details.replaceChildren(el('h4',chosen.title),el('p',chosen.summary),link);
   showReference('stock-card',chosen.id);
  }
  content.append(el('h3','Original TamaSma Cards'),el('span','Read-only reference',{class:'companion-badge'}),
   el('p','Eight original cards, summarized from Bandai. This is not a complete contents list. Browsing does not change the virtual slot or load DLC.'),
   field('Original card',card),details);
  card.addEventListener('change',show);show();
  return;
 }
 if(view==='Station Drops'){
  content.append(el('h3','Smart Station'),el('p','Original event previews only. Nothing changes the Smart card or save.'));
  for(const d of drops){
   const saved=state.designs.some(x=>x.id===d.id);
   const b=button(saved?'Saved local preview: '+d.title:'Save local event preview: '+d.title,()=>act(async()=>{
    requireDrop(d.id);const r=await log('item',{preview:d.id});if(!current())return;
    await update(v=>v.designs.some(x=>x.id===d.id)?v:{...v,designs:[{type:'smart-event-preview',id:d.id},...v.designs],log:[r,...v.log].slice(0,100)});
    say('Event preview saved locally.');draw();
   }));b.disabled=saved;content.append(el('p',d.title+' · '+d.items.map(([,name])=>name).join(', ')),b);
  }
  return;
 }
 const list=select('Virtual Smart card',[['','Empty slot'],...cards.map(x=>[x.id,x.title])]);
 list.value=state.slot??'';
 const preview=el('ul',null,{'aria-label':'Smart card preview contents'}),label=el('p',state.slot?'Active local card: '+cards.find(x=>x.id===state.slot)?.title:'Active local card: none');
  const art=()=>showReference('card',list.value);list.addEventListener('change',art);art();
 const category=select('Smart content category',[['all','All categories'],...kinds.map(k=>[k,k.replaceAll('-',' ')])]);
 const time=el('input',null,{type:'time','aria-label':'Clock preview time'});time.value='10:08';
 const dial=el('canvas',null,{width:'32',height:'32','aria-label':'Local clock face preview',role:'img'});
 const caption=el('p','',{role:'status'});
 function render(){
  const match=/^(\d{2}):(\d{2})$/.exec(time.value);
  const p=cardPreview(list.value||null,category.value,...(match?[Number(match[1]),Number(match[2])]:[10,8]));
  preview.replaceChildren(...(p?.items??[]).map(([k,v])=>el('li',k+' · '+v)));
  if(p&&!p.items.length)preview.append(el('li','No preview items in this category.'));
  dial.hidden=!p?.dial;
  caption.textContent=p?.dial?(p.dial.name+' · '+p.dial.label+' · local preview only'):'Choose a card for a clock face preview.';
  if(!p?.dial)return;
  const c=dial.getContext('2d');if(!c)return;
  const {colors:[base,ink,accent],hour,minute}=p.dial;
  c.fillStyle=base;c.fillRect(0,0,32,32);
  c.fillStyle=ink;
  for(let i=0;i<12;i++){
   const a=Math.PI*i/6;c.fillRect(16+Math.round(Math.sin(a)*13),16-Math.round(Math.cos(a)*13),1,1);
  }
  for(const [end,color] of [[hour,ink],[minute,accent]]){
   c.strokeStyle=color;c.lineWidth=2;c.beginPath();c.moveTo(16,16);c.lineTo(...end);c.stroke();
  }
  c.fillStyle=ink;c.fillRect(15,15,2,2);
 }
 for(const input of [list,category,time]){input.addEventListener('change',render);input.addEventListener('input',render);}
 render();
 content.append(el('h3','Virtual TamaSma Card Slot'),el('p','Shows original Companion packs. No physical card data, NOR writes, or guest DLC is loaded.'),
  label,field('Virtual card',list),field('Filter contents',category),preview,field('Preview time (does not set Smart’s clock)',time),dial,caption,button('Change local card',()=>act(async()=>{
   const previous=state.slot,next=list.value||null,replace=Boolean(previous&&next&&previous!==next);
   if(replace&&!confirm('Replace the active Companion card preview? This will not replace DLC in the game.'))return;
   if(!prepareCardChange(previous,next,replace).changed)return;
   const r=await log('cartridge',{previous,next});if(!current())return;
   await update(v=>{if(v.slot!==previous)throw Error('Card changed in another tab. Reopen Companion to review.');return {...v,slot:next,log:[r,...v.log].slice(0,100)};});
   say('Local card slot updated. No guest DLC changed.');draw();
 })));
}
