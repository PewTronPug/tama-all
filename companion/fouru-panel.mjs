import {requireProfile,inspectPack,emptyTouch,tapLocal,validateTouch,previewTouchCard,localPackCode,lookupLocalPack} from './devices/fouru-hub.mjs';
export function validateNfcBackup(id,entries){
 let ledger=0,friend=0;
 for(const r of entries){
  if(r?.type==='nfc-ledger'&&++ledger===1)validateTouch(id,r.value);
  else if(r?.type==='nfc-friend'&&++friend===1)profile(id,r);
  else if(r?.type==='nfc-pack')inspectPack(id,JSON.stringify(r.value));
  else throw Error('Invalid or duplicate local NFC record.');
 }
}
function profile(id,r){
 if(r.model!==id||typeof r.name!=='string'||!r.name.trim()||r.name.trim().length>32||!['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'].includes(r.zodiac)||typeof r.interest!=='string'||r.interest.length>60)throw Error('Enter a local friend name and choose a zodiac sign.');
 return {type:'nfc-friend',model:id,name:r.name.trim(),zodiac:r.zodiac,interest:r.interest.trim()};
}
export function drawFourU({showReference=()=>{},id,view,content,state,el,field,button,select,say,act,update,log,draw,current}){
 const cfg=requireProfile(id), entry=(s,type)=>s.designs.find(r=>r.type===type);
 const ledger=entry(state,'nfc-ledger')?.value??emptyTouch(id);
 const replace=(s,record,receipt)=>{
  const designs=[record,...s.designs.filter(r=>r.type!==record.type||record.type==='nfc-pack')];
  if(designs.length>100)throw Error('Local shelf is full.');
  return {...s,designs,log:[receipt,...s.log].slice(0,100)};
 };
 if(view==='Touch Spots'){
  content.append(el('h3','Virtual Touch Spot'),el('p','Touch count: '+ledger.touches+' · Castle milestone: '+Math.min(ledger.touches,1000)+'/1,000'),
    el('p','Bingo cards today in this ledger: '+ledger.bingo+'/4 · Local rewards: '+ledger.points),
    button('Tap random NFC device',()=>act(async()=>{
     const receipt=await log('mini-game',{mode:'local-touch'});
     if(!current())return;let result;
     await update(s=>{result=tapLocal(id,entry(s,'nfc-ledger')?.value??emptyTouch(id));return replace(s,{type:'nfc-ledger',value:result.state},receipt);});
     say([result.bingo?'Bingo':null,result.slots?'Slots reward':null,result.gachapon?'Gachapon':null].filter(Boolean).join(' · ')||'Local touch counted.');
     draw();
    })));
  return;
 }
 if(view==='Friend Profile'){
  const prev=entry(state,'nfc-friend'),name=el('input',null,{maxlength:'32'}),interest=el('input',null,{maxlength:'60'});
  const zodiac=select('Zodiac',['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'].map(x=>[x,x]));
  name.value=prev?.name??'';interest.value=prev?.interest??'';zodiac.value=prev?.zodiac??'Aries';
  const draft=()=>profile(id,{model:id,name:name.value,interest:interest.value,zodiac:zodiac.value});
  content.append(field('Friend name',name),field('Zodiac',zodiac),field('Interest',interest),button('Save local profile',()=>act(async()=>{
   const record=draft(),r=await log('design',{mode:'local-friend'});
   if(!current())return;await update(s=>replace(s,record,r));say('Local profile saved.');
  })));
  for(const mode of ['Fortune reading','Model dress-up','Gifting','Proposal'])content.append(button(mode,()=>act(async()=>{
   const record=draft(), r=await log('playdate',{mode});
   if(!current())return;await update(s=>({...s,log:[r,...s.log].slice(0,100)}));
   say(mode==='Fortune reading'?record.zodiac+' fortune: a new friend may visit your garden. Local simulation.':mode+' preview for '+record.name+'. No guest connection.');
  })));
  return;
 }
 if(view==='Pack Manager'){
  const file=el('input',null,{type:'file',accept:'.json,application/json','aria-label':'Local NFC pack'});
  const result=el('section');content.append(el('p','Only '+cfg.format+' preview manifests can be saved here. Inspect original download records separately; no native files are installed.'),file,
   button('Inspect local pack',()=>act(async()=>{
    result.replaceChildren();const f=file.files?.[0];
    if(!f||f.size>32768)throw Error('Choose a Companion JSON under 32 KB.');
    const value=inspectPack(id,await f.text());
    if(!current())return;
    result.append(el('h4',value.title),...value.items.map(i=>el('p',i.kind+' · '+i.name)),button('Save pack preview',()=>act(async()=>{
     const r=await log('cartridge',{mode:'local-nfc-pack',title:value.title});
     if(!current())return;await update(s=>replace(s,{type:'nfc-pack',value},r));say('Pack preview saved locally.');draw();
    })));
   })),result);
  const code=el('input',null,{type:'text',maxlength:'30',autocomplete:'off','aria-label':'Local pack code'});
  const found=el('section',null,{role:'status'});
  content.append(el('h3','Find a saved pack by code'),el('p','These codes open saved previews in this game slot only. They do not work on a Tamagotchi or in another app.'),
   field('Local pack code',code),button('Find local pack',()=>{
    if(!current())return;
    found.replaceChildren();
    try{
     const pack=lookupLocalPack(id,state.designs,code.value);
     const list=el('ul');for(const item of pack.items)list.append(el('li',item.name+' · '+item.kind));
     found.append(el('h4',pack.title),list);
    }catch(e){found.textContent=e.message;}
   }),found);
  for(const r of state.designs.filter(x=>x.type==='nfc-pack')){
   const value=localPackCode(id,r.value);
   content.append(el('p',r.value.title+' · '+r.value.items.length+' preview entries · '+value),
    button('Use code for '+r.value.title,()=>{if(current()){code.value=value;code.focus({preventScroll:true});}}));
  }
  return;
 }
 const cards=select('Virtual Touch Card',[['','None'],...cfg.cards]);cards.value=ledger.active??'';
 const art=()=>showReference('touch-card',cards.value);cards.addEventListener('change',art);art();
 const preview=el('section',null,{'aria-label':'Touch Card preview'});
 let selected=null;
 function render(){
  selected=cards.value?previewTouchCard(id,cards.value):null;
  preview.replaceChildren();
  if(!selected){preview.append(el('p','Choose a card to see original Companion content.'));return;}
  const list=el('ul');for(const item of selected.items)list.append(el('li',item.name+' · '+item.kind));
  preview.append(el('h4',selected.title),list);
 }
 cards.addEventListener('change',render);render();
 content.append(el('h3','Touch Card Library'),el('p','Original themed previews, not authentic downloads. No guest receives a card or unlock.'),
  field('Virtual Touch Card',cards),preview,
  button('Save Touch Card preview',()=>act(async()=>{
   const value=selected;if(!value)throw Error('Choose a Companion Touch Card first.');
   const same=r=>r?.type==='nfc-pack'&&JSON.stringify(r.value)===JSON.stringify(value);
   if(state.designs.some(same)){say('This Touch Card preview is already saved locally.');return;}
   const r=await log('cartridge',{mode:'local-touch-card-preview',title:value.title});if(!current())return;
   await update(s=>{if(s.designs.some(same))throw Error('This Touch Card preview is already saved locally.');return replace(s,{type:'nfc-pack',value},r);});
   say('Touch Card preview saved locally. No guest unlock.');draw();
  })),button('Select local card',()=>act(async()=>{
   const active=cards.value||null;
   validateTouch(id,{...ledger,active});
   const receipt=await log('cartridge',{mode:'local-touch-card',active});
   if(!current())return;await update(s=>replace(s,{type:'nfc-ledger',value:{...(entry(s,'nfc-ledger')?.value??emptyTouch(id)),active}},receipt));say('Local card selected.');
  })));
}
