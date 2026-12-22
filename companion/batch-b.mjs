import {validateStudy} from './devices/lab-study.mjs';
import {labTemplates,labColors,labJobs,labCatalog,makeLabCraft,labPackPreview,createLabJob,createUfoJob,createDocumentJob,createCleaningJob,createWatchJob,watchFaces,createHideJob,createPetRhythm,createGardenMood,gardenMoods,playGardenTone,createFluffyCatch,createEggTree} from './devices/paradise.mjs';
import idProfile from './devices/id.mjs';
import idlProfile from './devices/idl.mjs';
import {createAtelierDesign,stationPacksFor,readStationPack,inspectStationPack,validateStationPreview} from './devices/id-atelier.mjs';

export const batchBTabs=id=>id==='paradise'?['Catalog / Creator','Jobs / Garden Games','Lab Log / Packs','Egg Study','Backup','Transfer Log']:
  ['id','idl'].includes(id)?['Catalog / Creator','Station Games','Station Packs','Backup','Transfer Log']:null;
export function drawBatchB({showReference=()=>{},id,view,content,state,el,button,select,field,say,act,update,log,draw,current}){
 const isLab=id==='paradise', profile=id==='id'?idProfile:idlProfile;
 const append=async(kind,record,{save=false,points=0}={})=>{
  if(!current())return false;
  const receipt=await log(kind,record);
  if(!current())return false;
  await update(v=>{
   if(save&&record?.type==='atelier-pack'&&v.designs.some(x=>JSON.stringify(x)===JSON.stringify(record)))throw Error('Preview is already saved locally.');
   if(save&&v.designs.length>=100)throw Error('The local shelf is full.');
   return {...v,designs:save?[record,...v.designs]:v.designs,coins:Math.min(999999,v.coins+points),log:[receipt,...v.log].slice(0,100)};
  });return true;
 };
 if(view==='Jobs / Garden Games'||view==='Station Games'){
  let activeJob=0,stopCue=()=>{};
  const interactive=(key,title,round)=>{
   stopCue();
   const token=++activeJob, seed=Math.floor(Math.random()*0x100000000);
   const g=key==='ufo'?createUfoJob(seed):key==='documents'?createDocumentJob(seed):key==='clean'?createCleaningJob(seed):key==='watch'?createWatchJob(seed):key==='hide'?createHideJob(seed):key==='pet'?createPetRhythm(seed):key==='whatsup'?createGardenMood(seed):key==='fluffy'?createFluffyCatch(seed):key==='tree'?createEggTree(seed):createLabJob(key,seed);
   let claimed=false,feedback='',showText=false;
   const status=el('p','',{role:'status','aria-live':'polite'}), area=el('div');
   round.replaceChildren(el('h3',title),el('p',key==='fossils'?'Find all 3 fossils in 7 digs. Numbered tiles count unopened fossils directly beside them, not diagonally.':key==='ufo'?'Plug in exactly three batteries to match the launch target. Tap a connected battery to unplug it.':key==='documents'?'File at least 5 of 6 reports correctly. Garden is for plants, eggs and ponds. Workshop is for repairs, paints and tools.':key==='clean'?'Wipe dust and mud from three items. Leave printed decals and clear spots alone. You can make one mistake.':key==='watch'?'Spot the face that looks different in at least 3 of 4 rows. Tap a face or press A to move, then press B to confirm.':key==='hide'?'Remember the numbered leaf with the egg. Hide it when you are ready, then find it. Find at least 2 of 3.':key==='pet'?'Step through the Pat and Rest beats, then repeat the pattern at your own pace. Match at least 2 of 3.':key==='whatsup'?'Guess how the Tama behind the curtain feels. Play its sound or use the silent clue. Match 3 of 4.':key==='fluffy'?'Rise, glide, or sink one step as you fly to the next egg. Match its height to catch it. Catch at least 4 of 6. Play at your own pace.':key==='tree'?'Move the pad under the Shirotama with Left or Right, then Bounce. Land at least 5 of 6 jumps. There is no timer.':'Serve golden food and reject charred food. Sort at least 7 of 8 trays correctly.'),area,status);
   round.onkeydown=(key==='fluffy'||key==='tree')?(e)=>{
    const controls=key==='fluffy'?{ArrowUp:'rise',ArrowRight:'glide',ArrowDown:'sink'}:
      {ArrowLeft:'left',ArrowRight:'right',ArrowDown:'bounce'};
    const move=Object.hasOwn(controls,e.key)?controls[e.key]:null;
    if(!move||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||g.view().status!=='playing')return;
    e.preventDefault();if(!e.repeat)play(move,key+'-'+move);
   }:(key==='watch'||key==='whatsup')?(e)=>{
    const k=e.key.toLowerCase();
    if(!current()||token!==activeJob||g.view().status!=='playing'||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!['a','b'].includes(k)||(key==='whatsup'&&!g.view().heard))return;
    e.preventDefault();if(!e.repeat)play(k==='a'?'move':'confirm',(key==='watch'?'watch-':'mood-')+(k==='a'?'move':key==='whatsup'?'play':'confirm'));
   }:null;
   function play(choice,focus){
    if(!current()||token!==activeJob||!round.isConnected)return;
    if(key==='whatsup'&&choice==='confirm'){stopCue();showText=false;}
    const out=g.action(choice);feedback=out.feedback;render(focus);
   }
   function render(focus){
    const v=g.view();
    area.replaceChildren();
    status.textContent=[feedback,v.document?'Current report: '+v.document:'',key==='fossils'?v.score+'/3 fossils · '+v.attempts+'/7 digs':key==='ufo'?v.score+'/'+v.target+' energy · '+v.attempts+'/3 batteries':key==='clean'?v.score+'/9 spots cleaned · '+(v.attempts-v.score)+'/1 allowed mistakes':key==='watch'?v.score+' correct · '+v.attempts+'/4 rows':key==='hide'?v.score+' found · '+v.attempts+'/3 rounds':key==='pet'?v.score+' matched · '+v.attempts+'/3 phrases':key==='whatsup'?v.score+' correct · '+v.attempts+'/4 moods':key==='fluffy'?v.score+' caught · '+v.attempts+'/6 eggs':key==='tree'?v.score+' safe · '+v.attempts+'/6 jumps':v.score+' correct · '+v.attempts+(key==='documents'?'/6 filed':'/8 sorted'),v.status==='lost'?'Round over. No materials earned.':''].filter(Boolean).join(' ');
    if(key==='fossils'){
     const grid=el('div',null,{class:'companion-dig-grid','aria-label':'Fossil dig tiles'});
     v.tiles.forEach((tile,i)=>{
      const visible=tile===null?'Dig':tile==='fossil'?'Fossil':String(tile);
      const b=button(visible,()=>play(i,i));b.dataset.tile=String(i);
      b.setAttribute('aria-label','Tile '+(i+1)+' · '+(tile===null?'Dig':tile==='fossil'?'Fossil':tile+' nearby'));
      if(tile!==null||v.status!=='playing')b.disabled=true;
      grid.append(b);
     });area.append(grid);
    }else if(key==='ufo'){
     const grid=el('div',null,{class:'companion-ufo-grid','aria-label':'UFO batteries'});
     v.cells.forEach((value,i)=>{
      const b=button(value+' energy',()=>play(i,'battery-'+i));b.dataset.action='battery-'+i;
      b.setAttribute('aria-label','Battery '+(i+1)+' · '+value+' energy');
      b.setAttribute('aria-pressed',String(v.chosen.includes(i)));b.dataset.energy=String(value);
      b.disabled=v.status!=='playing';grid.append(b);
     });area.append(grid);
     if(v.status==='playing'){
      const launch=button('Launch UFO',()=>play('launch','launch'));launch.dataset.action='launch';area.append(launch);
     }
    }else if(key==='clean'){
     const grid=el('div',null,{class:'companion-dig-grid',style:'grid-template-columns:repeat(3,minmax(0,1fr))','aria-label':v.itemName+' cleaning tiles'});
     const labels={dust:'Dust',mud:'Mud',decal:'Decal',clear:'Clear',cleaned:'Wiped'};
     v.spots.forEach((spot,i)=>{
      const b=button(labels[spot],()=>play(i,i));b.dataset.tile=String(i);
      b.setAttribute('aria-label','Tile '+(i+1)+' · '+labels[spot]);
      b.disabled=v.used.includes(i)||v.status!=='playing';grid.append(b);
     });area.append(el('p','Item '+(v.item+1)+'/3: '+v.itemName,{class:'companion-tray'}),grid);
    }else if(key==='watch'&&v.status==='playing'){
     const grid=el('div',null,{class:'companion-dig-grid',style:'grid-template-columns:repeat(5,minmax(0,1fr))','aria-label':'Five faces'});
     v.faces.forEach((key,i)=>{
      const [art,label]=watchFaces[key],selected=i===v.cursor;
      const b=button(art,()=>play(i,'watch-tile-'+i));b.dataset.action='watch-tile-'+i;
      b.setAttribute('aria-label','Face '+(i+1)+' · '+label);b.setAttribute('aria-pressed',String(selected));
      b.style.paddingInline='0';b.style.fontFamily='monospace';
      if(selected)b.style.borderColor='currentColor';
      grid.append(b);
     });
     const move=button('A · Move',()=>play('move','watch-move'));
     const confirm=button('B · Confirm',()=>play('confirm','watch-confirm'));
     move.dataset.action='watch-move';confirm.dataset.action='watch-confirm';
     area.append(grid,move,confirm,el('p','Selected: face '+(v.cursor+1)+' · '+watchFaces[v.faces[v.cursor]][1]));
    }else if(key==='hide'&&v.status==='playing'){
     const grid=el('div',null,{class:'companion-dig-grid',style:'grid-template-columns:repeat(3,minmax(0,1fr))','aria-label':'Garden leaves'});
     for(let i=0;i<v.covers;i++){
      const egg=i===v.visibleEgg,title='Leaf '+(i+1);
      if(v.phase==='peek'){
       const cell=el('div',title+(egg?' · Egg':''),{class:'companion-tray'});
       if(egg)cell.dataset.gardenEgg='';grid.append(cell);
      }else{
       const leaf=button(title,()=>play(i,'garden-hide'));leaf.dataset.action='garden-leaf-'+i;grid.append(leaf);
      }
     }
     area.append(grid);
     if(v.phase==='peek'){
      const hide=button('Hide egg',()=>play('hide','garden-leaf-0'));
      hide.dataset.action='garden-hide';area.append(hide);
     }
    }else if(key==='pet'&&v.status==='playing'){
     if(v.phase==='listen'){
      const cue=button('Next beat',()=>play('cue',v.preview+1===v.length?'pet-start':'pet-cue'));
      cue.dataset.action='pet-cue';cue.disabled=v.preview===v.length;
      const again=button('Replay from first beat',()=>play('again','pet-cue'));
      again.disabled=v.preview===0;
      const start=button('Repeat rhythm',()=>play('start','pet-pat'));
      start.dataset.action='pet-start';start.disabled=v.preview!==v.length;
      const beat=v.beat===null?'Ready':v.beat==='pat'?'Pat':'Rest';
      area.append(el('p','Beat '+v.preview+'/'+v.length+': '+beat,{'aria-live':'polite','data-rhythm-beat':'',class:'companion-tray'}),cue,again,start);
     }else{
      const pat=button('Pat',()=>play('pat',v.input.length+1===v.length?'pet-cue':'pet-pat'));
      const rest=button('Rest',()=>play('rest',v.input.length+1===v.length?'pet-cue':'pet-rest'));
      pat.dataset.action='pet-pat';rest.dataset.action='pet-rest';
      const matches=v.input.map(x=>x==='pat'?'Pat':'Rest').join(' · ');
      area.append(el('p','Played '+v.input.length+'/'+v.length+' beats'+(matches?' · '+matches:''),{'aria-live':'polite'}),pat,rest);
     }
    }else if(key==='whatsup'&&v.status==='playing'){
     const curtain=el('p','Behind the curtain · round '+(v.attempts+1)+'/4',{class:'companion-tray'});
     const hear=button('Play sound',()=>{
      if(!current()||token!==activeJob)return;
      stopCue();play('cue','mood-play');
      stopCue=playGardenTone(g.view().cue.tone,()=>{
       if(current()&&token===activeJob)say('Sound unavailable. Choose Read silent clue.');
      });
     });
     hear.dataset.action='mood-play';
     const silent=button('Read silent clue',()=>{showText=true;play('cue','mood-silent');});silent.dataset.action='mood-silent';
     area.append(curtain,hear,silent);
     if(v.heard){
      if(showText)area.append(el('p',v.cue.text,{'aria-live':'polite','data-mood-clue':''}));
      const choices=el('div',null,{role:'group','aria-label':'Mood choices'});
      gardenMoods.forEach(({label},i)=>{
       const b=button(label,()=>play(i,'mood-'+i));b.dataset.action='mood-'+i;
       b.setAttribute('aria-pressed',String(v.cursor===i));choices.append(b);
      });
      const move=button('A · Move',()=>play('move','mood-move'));move.dataset.action='mood-move';
      const confirm=button('B · Confirm',()=>play('confirm','mood-play'));confirm.dataset.action='mood-confirm';
      area.append(choices,move,confirm);
     }
    }else if(key==='fluffy'&&v.status==='playing'){
     const sky=el('div',null,{class:'companion-tray','data-fluffy-sky':'',role:'group','aria-label':'Fluffy and next egg positions'});
     sky.dataset.altitude=String(v.altitude);sky.dataset.egg=String(v.egg);
     for(const lane of [2,1,0]){
      const labels=[v.levels[lane],lane===v.altitude?'Fluffy':'',lane===v.egg?'Egg':''].filter(Boolean);
      sky.append(el('p',labels.join(' · ')));
     }
     area.append(sky);
     for(const [move,label] of [['rise','Rise ↑'],['glide','Glide →'],['sink','Sink ↓']]){
      const b=button(label,()=>play(move,'fluffy-'+move));b.dataset.action='fluffy-'+move;area.append(b);
     }
    }else if(key==='tree'&&v.status==='playing'){
     const court=el('div',null,{class:'companion-tray','data-tree-court':'',role:'group','aria-label':'Egg Tree landing and pad'});
     court.dataset.pad=String(v.pad);court.dataset.landing=String(v.landing);
     court.append(el('p','Shirotama: '+v.lanes[v.landing]),el('p','Pad: '+v.lanes[v.pad]));
     area.append(court);
     for(const [move,label] of [['left','Left ←'],['right','Right →'],['bounce','Bounce ↓']]){
      const b=button(label,()=>play(move,'tree-'+move));b.dataset.action='tree-'+move;area.append(b);
     }
    }else if(v.document){
     const report=el('p',v.document,{class:'companion-tray','data-lab-document':''});
     const garden=button('File in Garden',()=>play('garden','garden'));
     const workshop=button('File in Workshop',()=>play('workshop','workshop'));
     garden.dataset.action='garden';workshop.dataset.action='workshop';
     area.append(report,garden,workshop);
    }else if(v.tray){
     const name=el('p',v.tray.name+' · '+(v.tray.burnt?'Charred':'Golden'),{class:'companion-tray','data-burnt':String(v.tray.burnt)});
     const serve=button('Serve',()=>play('serve','serve')),reject=button('Reject',()=>play('reject','reject'));
     serve.dataset.action='serve';reject.dataset.action='reject';area.append(name,serve,reject);
    }
    if(v.reward&&!claimed){
     const claim=button('Claim '+v.reward+' local materials',()=>act(async()=>{
      if(claimed||!current()||token!==activeJob||!round.isConnected)return;
      claim.disabled=true;
      try{
       if(await append('mini-game',{challenge:key,materials:v.reward,score:v.score,attempts:v.attempts},{points:v.reward})){
        claimed=true;say('Earned '+v.reward+' local materials.');if(token===activeJob&&current())draw();
       }
      }finally{if(!claimed)claim.disabled=false;}
     }));claim.dataset.action='next';area.append(claim);
    }
    if(v.status!=='playing'&&!v.reward){
     const again=button('Play again',()=>interactive(key,title,round));again.dataset.action='next';area.append(again);
    }
    if(focus!==undefined){
     const target=area.querySelector('[data-action="next"]')??
      (typeof focus==='number'?area.querySelector('[data-tile="'+focus+'"]:not(:disabled)')??area.querySelector('[data-tile]:not(:disabled)'):area.querySelector('[data-action="'+focus+'"]'));
     target?.focus();
    }
   }
   render(key==='watch'?'watch-tile-0':key==='hide'?'garden-hide':key==='pet'?'pet-cue':key==='whatsup'?'mood-play':key==='fluffy'?'fluffy-glide':key==='tree'?'tree-bounce':undefined);
  };

  const round=el('section');
  content.append(el('p','Local materials: '+state.coins),el('p','Quick challenges. Rewards never change the game.'),round);
  const jobs=isLab?labJobs:profile.games;
  for(const [key,title,prompt,choices,answer] of jobs)content.append(button(title,()=>{
   if(isLab&&['fossils','factory','ufo','documents','clean','watch','hide','pet','whatsup','fluffy','tree'].includes(key)){interactive(key,title,round);return;}
   stopCue();round.onkeydown=null;
   const token=++activeJob;round.replaceChildren(el('h3',title),el('p',prompt));let done=false;
   const order=choices.map((label,i)=>({label,i}));
   for(let n=order.length-1;n>0;n--){const j=Math.floor(Math.random()*(n+1));[order[n],order[j]]=[order[j],order[n]];}
   for(const {label,i} of order)round.append(button(label,()=>act(async()=>{
    if(done||!current()||token!==activeJob||!round.isConnected)return;
    if(i!==answer){say('Try again.');return;}
    done=true;
    if(await append('mini-game',{challenge:key,materials:2},{points:2})){say('Earned 2 local materials.');draw();}
   })));
  }));
  return;
 }
 if(view==='Station Packs'&&!isLab){
  const preview=el('section',null,{'aria-label':'Station pack preview'});
  const file=el('input',null,{type:'file',accept:'.json,application/json','aria-label':'Atelier pack JSON'});
  let revision=0;
  const show=(p,token)=>{
   if(!current()||token!==revision)return;
   const ul=el('ul');for(const x of p.items)ul.append(el('li',x.name+' · '+x.kind));
   preview.replaceChildren(el('h4',p.title),ul,button('Save local Station preview',()=>act(async()=>{
    if(!current()||token!==revision)return;
    if(state.designs.some(x=>JSON.stringify(x)===JSON.stringify(p))){say('Preview is already saved locally.');return;}
    if(await append('cartridge',p,{save:true})){say('Station preview saved. No IR transfer.');draw();}
   })));
  };
  content.append(el('h3',profile.model==='id'?'iD Station Packs':'iD L Station Packs'),
   el('p','Browse Companion metadata for this edition or inspect an original download above. Native IR delivery and guest transfers are locked.'));
  for(const preset of stationPacksFor(id))content.append(button(preset.title,()=>show(readStationPack(id,JSON.stringify(preset)),++revision)));
  content.append(field('Preview Companion JSON pack',file),button('Inspect Atelier JSON',()=>act(async()=>{
   const token=++revision,f=file.files?.[0];preview.replaceChildren();
   const parsed=await inspectStationPack(id,f,()=>current()&&token===revision);
   if(parsed)show(parsed,token);
  })),preview);
  for(const p of state.designs.filter(x=>x?.type==='atelier-pack'))content.append(el('p','Saved Station preview: '+p.title));
  return;
 }
 if(view==='Lab Log / Packs'){
  const memo=el('textarea',null,{maxlength:'1000','aria-label':'Research notes'});
  memo.value=state.notes;
  const pack=el('input',null,{type:'file',accept:'.json,application/json','aria-label':'Lab pack JSON'});
  const preview=el('div',null,{'aria-live':'polite'});
  content.append(el('h3','Lab Log'),el('p','Track discovered characters, genes, eggs, and planets in your own notes. No game state is read.'),
   field('Research notes',memo),button('Save research notes',()=>act(async()=>{await update(v=>({...v,notes:memo.value}));say('Research notes saved locally.');})),
   el('h3','Seasonal catalog preview'),el('ul'));
  for(const [name,category] of labCatalog)content.lastElementChild.append(el('li',name+' · '+category+' · preview only'));
  content.append(field('Preview a local pack',pack),button('Inspect Lab pack',()=>act(async()=>{
   const f=pack.files?.[0];preview.replaceChildren();if(!f||f.size>32768)throw Error('Choose a Companion JSON pack under 32 KB.');
   const p=labPackPreview(await f.text());if(!current())return;
   preview.append(el('h4',p.title),...p.items.map(x=>el('p',x.name+' · '+x.category+(x.neonOnly?' · Neon metadata only':''))),
    button('Save local pack preview',()=>act(async()=>{if(await append('cartridge',{type:'lab-pack',...p},{save:true})){say('Preview saved. Nothing was sent to Paradise.');draw();}})));
  })),preview);
  for(const p of state.designs.filter(x=>x?.type==='lab-pack'))content.append(el('p','Saved preview: '+p.title+' · '+p.items?.length+' entries'));
  content.append(el('p','Gift and playdate are separate locked guest actions. Send Food and Lab Invite are not enabled.'));
  return;
 }
 const options=isLab?Object.entries(labTemplates).map(([k,[cat]])=>[k,k+' · '+cat]):profile.rooms.map(r=>[r.id,r.title+' · '+r.host]);
 const template=select(isLab?'Lab template':'Atelier room',options);
 const name=el('input',null,{maxlength:isLab?'48':'36','aria-label':'Design name'});
 const base=isLab?select('Base color',Object.keys(labColors).map(c=>[c,c])):el('input',null,{type:'color','aria-label':'Base color'});
 const accent=isLab?select('Accent color',Object.keys(labColors).map(c=>[c,c])):el('input',null,{type:'color','aria-label':'Accent color'});
 const canvas=el('canvas',null,{width:'8',height:'8','aria-label':'Original local design preview, not game art'}), caption=el('p');let record;
 base.value=isLab?'mint':'#ecc7da';accent.value=isLab?'gold':'#8d6998';
 function preview(){
  try{
   let pixels;
   if(isLab){
    record=makeLabCraft({template:template.value,base:base.value,accent:accent.value,name:name.value||template.value});
    pixels=labTemplates[record.template].slice(1).map(row=>[...row].map(n=>n==='0'?null:labColors[n==='1'?record.base:record.accent]));
   }else{
    const draft=createAtelierDesign(id,{kind:template.value,name:name.value,baseColor:base.value,accentColor:accent.value});
    pixels=draft.pixels;record={model:id,kind:draft.kind,name:draft.name,baseColor:draft.palette[0],accentColor:draft.palette[1]};
   }
   caption.textContent=record.name+' · '+(record.category||record.kind);
   const ctx=canvas.getContext('2d');if(ctx){ctx.clearRect(0,0,8,8);pixels.forEach((row,y)=>row.forEach((v,x)=>{if(v){ctx.fillStyle=v;ctx.fillRect(x,y,1,1);}}));}
  }catch(e){record=null;caption.textContent=e.message;}
 }
 const reference=()=>showReference(isLab?'craft':'atelier',template.value);template.addEventListener('change',reference);reference();
 for(const input of [template,name,base,accent]){input.addEventListener('input',preview);input.addEventListener('change',preview);}
 preview();
 content.append(el('h3',isLab?'Craft Room':'Home Station+ Atelier'),field(isLab?'Template':'Room',template),field('Name',name),field('Base color',base),field('Accent color',accent),canvas,caption,
   button('Save local design',()=>act(async()=>{if(!record)throw Error('Complete the design first.');if(await append('design',record,{save:true})){say('Design saved in Companion only.');draw();}})),
   el('h4','Local design shelf'));
 for(const item of state.designs)if(!item?.type&&typeof item?.name==='string')content.append(el('p',item.name));
}
export function validateBatchBBackup(id,designs){
 if(id==='id'||id==='idl')for(const x of designs){if(x?.type==='atelier-pack'){validateStationPreview(id,x);continue;}if(x?.model!==id)throw Error('Atelier design belongs to a different model.');createAtelierDesign(id,x);}
 if(id==='paradise')for(const x of designs){
   if(x?.type==='lab-pack')labPackPreview(JSON.stringify({format:'tama-all-paradise-lab-v1',title:x.title,items:x.items}));
   else if(x?.type==='lab-study')validateStudy(x);
   else makeLabCraft(x);
 }
}
