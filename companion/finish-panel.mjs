import {figures,market,townCodes,prepareFigureSwap,marketItem,dekaWheel,redeemTown,arrangePetHouse,figureArcade} from './devices/deka-town.mjs';
import {friendsCatalog,previewFriends,jewelryColors,styleJewelry,friendsBumpDraft,friendsDraftTitle} from './devices/friends.mjs';
export function drawFinish({showReference=()=>{},id,view,content,state,el,button,field,select,say,act,update,log,draw,current}){
 const emit=(kind,data,mutate,msg)=>act(async()=>{
  const rec=await log(kind,data);if(!current())return;
  await update(v=>{const w=mutate(v);return w===v?v:{...w,log:[rec,...v.log].slice(0,100)};});
  if(current()){say(msg);draw();}
 });
 const add=(s,n)=>({...s,coins:Math.min(999999,s.coins+n)});
 if(id==='pluscolor'){
  if(view==='Pet House'){
   const previous=state.designs.find(x=>x.type==='deka-pet-house');
   const inventory=v=>v.designs.filter(x=>x.type==='deka-purchase').map(x=>x.id);
   const theme=select('Pet House theme',[['garden','Garden'],['moon','Moon'],['sunset','Sunset']]);theme.value=previous?.theme??'garden';
   const room=select('Room decoration',[['','No decoration'],...market.filter(x=>x.kind==='Room'&&inventory(state).includes(x.id)).map(x=>[x.id,x.title])]);room.value=previous?.room??'';
   const stage=el('div',null,{class:'companion-deka-room',role:'img'}), caption=el('p');
   const refresh=()=>{
    stage.dataset.theme=theme.value;stage.dataset.curtain=String(Boolean(room.value));
    const name=theme.options[theme.selectedIndex]?.textContent??theme.value;
    caption.textContent=name+' · '+(room.value?marketItem(room.value).title:'No decoration');
    stage.setAttribute('aria-label',caption.textContent);
   };
   for(const input of [theme,room])input.addEventListener('change',refresh);
   refresh();
   content.append(el('h3','Pet House'),el('p','Arrange a local room. This cannot change your pet or guest save. Buy room decorations in Tamatama Market.'),
    field('Theme',theme),field('Decoration',room),stage,caption,
    button('Save local Pet House',()=>{const draft={theme:theme.value,room:room.value||null};return emit('design',draft,v=>{
     const record=arrangePetHouse({...draft,owned:inventory(v)});
     const old=v.designs.find(x=>x.type==='deka-pet-house');
     if(JSON.stringify(old)!==JSON.stringify(previous))throw Error('Pet House changed in another tab. Reopen this section.');
     if(JSON.stringify(old)===JSON.stringify(record))return v;
     return {...v,designs:[record,...v.designs.filter(x=>x.type!=='deka-pet-house')]};
    },'Pet House saved in Companion only.');}));
   return;
  }
  if(view==='Gotchi Bank'){
   content.append(el('h3','Gotchi Bank'),el('p','Local balance: '+state.coins),el('p','Practice points only. No IR, game balance or cash value.'),
    button('Earn 4 local points',()=>emit('mini-game',{mode:'practice'},s=>add(s,4),'Added 4 points locally.')),
    button('Spin Double-or-Skull',()=>emit('mini-game',{mode:'wheel'},s=>({...s,coins:dekaWheel(s.coins,Math.random()).points}),'Wheel complete. Check your local balance.')));
   return;
  }
  content.append(el('h3','Home Deka · Tamatama Market'),el('p','Original local catalog. No product or points are sent to Plus Color.'),el('p','Local balance: '+state.coins));
  for(const x of market){
   const bought=state.designs.some(r=>r.id===x.id);
   const b=button(bought?'Collected '+x.title:'Buy '+x.title+' · '+x.price,()=>emit('item',{id:x.id},s=>{
    const item=marketItem(x.id);if(s.designs.some(r=>r.id===item.id))return s;if(s.coins<item.price)throw Error('Earn more local practice points in Gotchi Bank.');
    return {...s,coins:s.coins-item.price,designs:[{type:'deka-purchase',id:item.id},...s.designs]};
   },'Added to local Companion inventory only.'));b.disabled=bought;content.append(b);
  }
  content.append(el('a','Bandai Plus Color reference',{href:'https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112562319000',target:'_blank',rel:'noreferrer'}));
  return;
 }
 if(id==='tamago'){
  if(view==='Offline TamaTown'){
   const code=select('Companion-only code',Object.keys(townCodes).map(k=>[k,k]));
   content.append(el('h3','Offline TamaTown rewards'),el('p','Local balance: '+state.coins),el('p','These are Tama All’s own reward tokens, not legacy login or logout codes.'),field('Local reward',code),button('Collect local reward',()=>{
    const k=code.value;
    return emit('item',{reward:k},s=>({...add(s,townCodes[k]),designs:[redeemTown(k,s.designs),...s.designs]}),'Reward collected locally.');
   }));
   return;
  }
  if(view==='Figure Arcade'){
   const figure=figures.find(x=>x.id===state.slot);
   content.append(el('h3','Figure Arcade'),el('p','Original local activities. Points stay in Companion.'),el('p','Local balance: '+state.coins));
   if(!figure){content.append(el('p','Choose a virtual figure in the rack to unlock an activity.'));return;}
   const area=el('section'),body=el('div');area.append(el('h4',figure.game),el('p','Sort at least four of five cards correctly.'),body);
   let game;
   function start(){game=figureArcade(figure.id,Math.floor(Math.random()*0x100000000));render();}
   function render(focus=false){
    if(!current())return;
    const v=game.view();body.replaceChildren(el('p',v.correct+' correct · '+v.turn+'/5 sorted',{role:'status'}));let first;
    if(v.status==='playing'){
     body.append(el('p',v.prompt,{'data-figure-card':''}));
     v.choices.forEach((c,i)=>{const b=button(c,()=>{game.answer(i);render(true)});b.dataset.arcadeChoice=String(i);first??=b;body.append(b);});
    }else if(v.status==='won'){
     first=button('Claim 5 local figure points',()=>{return emit('mini-game',{mode:'figure-arcade',figure:figure.id,score:v.correct,reward:v.reward},x=>{
      if(x.slot!==figure.id)throw Error('The local figure changed in another tab. Reopen the arcade.');
      return add(x,v.reward);
     },'Earned 5 local figure points.');});body.append(first);
    }else{
     body.append(el('p','Round over. No local points earned.'));
     first=button('Try another arcade round',start);body.append(first);
    }
    if(focus)first?.focus();
   }
   content.append(area);start();return;
  }
  const drawer=select('Virtual figure',[['','Empty rack'],...figures.map(x=>[x.id,x.name])]);drawer.value=state.slot??'';
  const art=()=>showReference('figure',drawer.value);drawer.addEventListener('change',art);art();
  const detail=el('p'),render=()=>{const x=figures.find(x=>x.id===drawer.value);detail.textContent=x?x.shop+' · '+x.game+' (local previews)':'No figure preview.';};
  drawer.addEventListener('change',render);render();
  content.append(el('h3','Gotchi Figure Rack'),el('p','Active local figure: '+(figures.find(x=>x.id===state.slot)?.name??'none')),field('Figure',drawer),detail,
    button('Change local figure',()=>{
     const old=state.slot,next=drawer.value||null,replace=Boolean(old&&next&&next!==old);
     if(replace&&!confirm('Replace this Companion figure preview? The emulated slot stays untouched.'))return;
     return emit('cartridge',{next},s=>{
      if(s.slot!==old)throw Error('The local slot changed in another tab.');
      return prepareFigureSwap(old,next,replace).changed?{...s,slot:next}:s;
     },'Local figure slot updated. No game cart changed.');
    }));
  return;
 }
 if(view==='Jewelry Studio'){
  const tiles=friendsCatalog.filter(x=>x.kind==='jewelry');
  const base=select('Jewelry template',tiles.map(x=>[x.id,x.title]));
  const colors=Object.keys(jewelryColors).map(x=>[x,x]);
  const band=select('Band color',colors),gem=select('Gem color',colors);gem.value='gold';
  const canvas=el('canvas',null,{width:'12',height:'12',role:'img','aria-label':'Local jewelry preview'});
  const label=el('p');
  const describe=d=>tiles.find(x=>x.id===d.base).title+' · '+d.band+' band · '+d.gem+' gem';
  const selection=()=>styleJewelry({base:base.value,band:band.value,gem:gem.value});
  function paint(){
   const d=selection(), c=canvas.getContext('2d');label.textContent=describe(d);
   canvas.setAttribute('aria-label','Local jewelry preview: '+label.textContent);
   if(!c)return;
   c.clearRect(0,0,12,12);c.fillStyle=jewelryColors[d.band];
   for(const [x,y,w,h] of [[3,5,6,1],[2,6,2,4],[8,6,2,4],[3,10,6,1]])c.fillRect(x,y,w,h);
   c.fillStyle=jewelryColors[d.gem];
   const gemPixels={
    'paper-star':[[5,1,2,5],[3,3,6,2],[4,5,4,1]],
    'rainbow-band':[[3,2,6,3],[4,1,4,1],[4,5,4,1]],
    'flower-beads':[[5,1,2,5],[3,2,2,3],[7,2,2,3]]
   };
   for(const pos of gemPixels[d.base])c.fillRect(...pos);
  }
  for(const control of [base,band,gem])control.addEventListener('change',paint);
  paint();
  content.append(el('h3','Dream Town Jewelry Studio'),el('p','Create a local preview. It is never sent by Bump and does not unlock an item in Friends.'),
   field('Template',base),field('Band color',band),field('Gem color',gem),canvas,label,
   button('Save local jewelry',()=>{
    const rec=selection(), same=x=>JSON.stringify(x)===JSON.stringify(rec);
    return emit('design',rec,v=>{
     if(v.designs.some(same))throw Error('This local design is already saved.');
     if(v.designs.length>=100)throw Error('The local jewelry drawer is full.');
     return {...v,designs:[rec,...v.designs]};
    },'Jewelry saved in Companion only.');
   }),el('h4','Local jewelry drawer'));
  for(const d of state.designs.filter(x=>x.type==='friends-jewelry'))content.append(el('p','Saved: '+describe(d)));
  return;
 }
 if(view==='Bump Preview'){
  const choice=select('Bump preview kind',[...friendsCatalog.map(x=>[x.id,x.title]),['text','Text message']]);
  const message=el('input',null,{maxlength:'24','aria-label':'Local message'});
  const selection=()=>{
   const item=friendsCatalog.find(x=>x.id===choice.value);
   return {from:id,to:'friends',kind:item?.kind??'text',value:item?.id??message.value};
  };
  const drafts=state.designs.filter(x=>x.type==='friends-bump-draft');
  content.append(el('h3','Friends Bump preview'),el('p','This is practice for Friends only. Nothing is sent or installed, and it does not use 4U NFC.'),
   field('Preview exchange',choice),field('Message (for text mode)',message),button('Preview Friend Bump',()=>act(async()=>{
    const p=previewFriends(selection());
    const r=await log(p.kind==='playdate'?'playdate':'packet',{mode:'friends-local',kind:p.kind});
    if(!current())return;await update(s=>({...s,log:[r,...s.log].slice(0,100)}));say(p.title+' · preview only; not sent.');
   })),button('Save local Bump draft',()=>act(async()=>{
    const draft=friendsBumpDraft(selection());
    const r=await log(draft.kind==='playdate'?'playdate':'packet',draft);
    if(!current())return;
    await update(s=>{
     const local=s.designs.filter(x=>x.type==='friends-bump-draft');
     if(local.some(x=>x.kind===draft.kind&&x.value===draft.value))throw Error('This draft is already saved.');
     if(local.length>=20||s.designs.length>=100)throw Error('The local draft drawer is full.');
     return {...s,designs:[draft,...s.designs],log:[r,...s.log].slice(0,100)};
    });
    if(current()){say('Bump draft saved here only. Not sent.');draw();}
   })),el('h4','Saved Bump drafts'),el('p','Draft text and gifts are included if you export a Companion backup.'));
  if(!drafts.length)content.append(el('p','No saved drafts yet.'));
  for(const draft of drafts)content.append(el('p',friendsDraftTitle(draft)+' · local draft'));
  return;
 }
 content.append(el('h3','Dream Town'),el('p','Original local kiosk previews. Points never change the game.'),el('p','Local points: '+state.coins),
  ...friendsCatalog.map(x=>el('p',x.title+' · '+x.kind)),
  button('Collect Dream Town practice reward',()=>emit('mini-game',{mode:'dream-town'},s=>add(s,3),'Added 3 local practice points.')));
}
