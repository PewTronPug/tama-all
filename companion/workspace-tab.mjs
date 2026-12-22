import {parseColorDownloadContainer,COLOR_DOWNLOAD_MAX_BYTES} from './devices/color-download-container.mjs';
import {actionGuide,companionMode} from './action-guide.mjs';
import {assetPreview} from './asset-preview.mjs';
import {validateFriendsBackup} from './devices/friends.mjs';
import {drawLabStudy} from './lab-study-panel.mjs';
import {drawPsPacks} from './ps-pack-panel.mjs';
import {validatePsPreview} from './devices/ps-pack-preview.mjs';
import {drawFinish} from './finish-panel.mjs';
import {validateFinishBackup} from './devices/deka-town.mjs';
import {classicCare,classicQuickGuide,classicGrowthReference,stages} from './devices/classic-care.mjs';
import {drawSmart} from './smart-panel.mjs';
import {drawPix} from './pix-panel.mjs';
import {validateSmartBackup} from './devices/smart.mjs';
import {validatePixBackup} from './devices/pix-code-studio.mjs';
import {drawFourU,validateNfcBackup} from './fouru-panel.mjs';
import {mountStationPreview,validateParkBackup} from './devices/meets-on.mjs';
import {batchBTabs,drawBatchB,validateBatchBBackup} from './batch-b.mjs';
import {companionIntro,deviceFor,registry} from './registry.mjs';
import {createAdapter,draftPayload} from './transfer.mjs';
import {createCompanionStore,reviewCompanionBackup} from './local-store.mjs';
import {PS_CATALOG,PS_PIERCES,TOPPINGS,createDesign,requirePierce,createGame,createMemoryLadder} from './devices/ps.mjs';
import {archive} from './catalog/archive.mjs';

const el=(tag,text,attrs={})=>{const x=document.createElement(tag);if(text)x.textContent=text;for(const [k,v] of Object.entries(attrs))x.setAttribute(k,v);return x;};
const button=(s,fn)=>{const b=el('button',s,{type:'button'});b.addEventListener('click',fn);return b;};
const option=(v,l)=>{const x=el('option',l);x.value=v;return x;};
function select(label,opts){const x=el('select',null,{'aria-label':label});for(const [v,l] of opts)x.append(option(v,l));return x;}
function field(label,input){const l=el('label',label);l.append(input);return l;}
const format=r=>r.acceptedByGuest?'Guest accepted':r.mode==='simulated'?'Local only':'Not received';
export function mountCompanion(root,{id,scope,openNativeLab,openMeetsView,useMeetsPoints,readMeetsPoints,readClassicCheckpoint,openPixCameraControls,probePixNativeScan,saveSmartBeforeCard,readSmartCardDiagnostics,readParadiseDiagnostics,exportGameCheckpoint}){
 if(!Object.hasOwn(registry,id)){root.replaceChildren();root.hidden=true;return ()=>{};}
 const d=deviceFor(id), store=createCompanionStore({deviceId:id,scope}), a=createAdapter(id,store);
 let live=true,state,snapshotView,view=id==='on'?'App Park':d.available?'Catalog / Creator':'Catalog',generation=0,gameTimer,revoke=[],activeAction=null;
 const panel=el('details',null,{class:'companion-panel'}), summary=el('summary','Companion · '+d.title);
 const title=el('h2',d.title), badge=el('span',d.wire?'Simulated / Local':'Read-Only Archive',{class:'companion-badge'});
 const guard=el('p',d.wire?'Locked — Needs Fixture: '+d.wire+'. Nothing is sent to the game.':'This model has no transfer port.');
 const imagery=el('div'),showReference=assetPreview(imagery,{device:id,name:d.name,archive:!d.wire});
 const tabs=el('nav',null,{'aria-label':'Companion sections'}), content=el('section',null,{class:'companion-body'});
 const context=el('div',null,{class:'companion-mode','aria-label':'Current activity status'});
 const status=el('p','',{'role':'status','aria-live':'polite'});
 const undoBox=el('div',null,{class:'companion-undo'});undoBox.hidden=true;
 panel.append(summary,title,el('p',companionIntro[id]),badge,guard);
 if(id==='paradise'&&typeof openNativeLab==='function'){
  const native=el('section',null,{class:'companion-native','aria-label':'Play the original My Lab'});
  native.append(el('h3','Play the original My Lab'),
   el('span','Live emulator',{class:'companion-badge', 'data-mode':'live'}),
   el('p','This opens the existing My Lab emulator. Use your own local firmware and Save & leave when you’re done. Lab saves stay separate from your Paradise pet and from the previews below.'),
   button('Open My Lab emulator',()=>{if(live)openNativeLab();}));
  panel.append(native);
 }
 if(id==='paradise'&&typeof readParadiseDiagnostics==='function'){
  const section=el('section',null,{class:'companion-native','aria-label':'Paradise native UART diagnostic'}),message=el('p',null,{role:'status'}),out=el('textarea',null,{readonly:'','aria-label':'Paradise UART diagnostic receipt',rows:'4'});out.hidden=true;
  const b=button('Read Paradise link diagnostic',()=>{if(!live)return;out.value='';out.hidden=true;
   try{const r=readParadiseDiagnostics();out.value=JSON.stringify(r,null,2);out.hidden=false;message.textContent='Guest clock observed. UART connection state and Neon edition are not verified. All four transfer paths remain locked.';}
   catch(e){message.textContent=e.message;}});
  section.append(el('h3','Read-only UART check'),b,message,out);panel.append(section);
 }
 if(id==='smart'&&typeof saveSmartBeforeCard==='function'){
  const section=el('section',null,{class:'companion-native','aria-label':'Smart game checkpoint'});
  const message=el('p',null,{role:'status'});
  const save=button('Save Smart game now',async()=>{
   if(!live||save.disabled)return;
   save.disabled=true;
   try{
    await saveSmartBeforeCard();
    if(live)message.textContent='Your Smart game checkpoint was saved. No card was installed.';
   }catch(e){if(live)message.textContent=e.message;}
   finally{if(live)save.disabled=false;}
  });
  section.append(el('h3','Smart game checkpoint'),
   el('p','Pause your game to save its current progress. This uses the regular game save and does not replace downloadable card content.'),save,message);
  panel.append(section);
 }
 if(id==='smart'&&typeof readSmartCardDiagnostics==='function'){
  const section=el('section',null,{class:'companion-native','aria-label':'Smart native card bus diagnostic'}),message=el('p',null,{role:'status'}),out=el('textarea',null,{readonly:'','aria-label':'Smart card diagnostic receipt',rows:'4'});out.hidden=true;
  const b=button('Read Smart card bus diagnostic',async()=>{if(!live||b.disabled)return;b.disabled=true;out.value='';out.hidden=true;
   try{const r=await readSmartCardDiagnostics();if(live){out.value=JSON.stringify(r,null,2);out.hidden=false;message.textContent='NOR activity is not card detection. Active pet dependency is unknown; card replacement remains locked.';}}
   catch(e){if(live)message.textContent=e.message;}finally{if(live)b.disabled=false;}});
  section.append(el('h3','Read-only card interface check'),el('p','Pause the game. Read the internal NOR state separately from the currently unverified removable card bus; no data is written.'),b,message,out);panel.append(section);
 }
 if(typeof exportGameCheckpoint==='function'){
  const section=el('section',null,{class:'companion-native','aria-label':'Game checkpoint backup'});
  const message=el('p',null,{role:'status'});
  const backup=button('Download game checkpoint',async()=>{
   if(!live||backup.disabled)return;
   backup.disabled=true;
   try{
    await exportGameCheckpoint();
    if(live)message.textContent='Checkpoint download requested. Your game and Companion data were not changed.';
   }catch(e){if(live)message.textContent=e.message;}
   finally{if(live)backup.disabled=false;}
  });
  section.append(el('h3','Back up this game'),
   el('p','Download the last full checkpoint for this game slot before trying a Companion preview. If you only have an older save, use the game’s regular export instead.'),backup,message);
  panel.append(section);
 }
 if(id==='pix'&&typeof openPixCameraControls==='function'){
  const section=el('section',null,{class:'companion-native','aria-label':'Original Pix camera'});
  const message=el('p',null,{role:'status'});
  section.append(el('h3','Original Pix camera'),
   el('p','Open the camera controls for your running game. This does not turn on your camera or scan a Companion code.'),
   button('Open game camera controls',()=>{
    if(!live)return;
    try{openPixCameraControls();message.textContent='';}
    catch(e){message.textContent=e.message;}
   }),message);
  panel.append(section);
 }
 if((id==='pix'||id==='pixparty')&&typeof probePixNativeScan==='function'){
  const diagnostic=el('section',null,{class:'companion-native'}),message=el('p',null,{role:'status'}),output=el('textarea',null,{readonly:'','aria-label':'Native optical transport diagnostic',rows:'4'});output.hidden=true;
  const read=button('Capture read-only camera diagnostic',async()=>{
   if(!live||read.disabled)return;read.disabled=true;output.hidden=true;output.value='';
   try{const r=await probePixNativeScan();if(live){output.value=JSON.stringify(r,null,2);output.hidden=false;message.textContent=r.unavailableReason??'Camera transport readback only. QR scan verification remains locked.';}}
   catch(e){if(live)message.textContent=e.message;}
   finally{if(live)read.disabled=false;}
  });
  diagnostic.append(el('h3','Developer optical diagnostic'),el('p','Open the real guest camera or scanner first. This reads its transport state only. It never requests the phone camera, injects a code, or proves optical recognition.'),read,message,output);panel.append(diagnostic);
 }
 if(id==='on'&&typeof openMeetsView==='function'){
  const native=el('section',null,{class:'companion-native','aria-label':'Existing Meets Studio tools'});
  native.append(el('h3','Meets Studio'),
   el('p','Open the original tools for wallpapers, items, and supported local saves. Star Trail keeps your existing pet separate.'),
   button('Open Meets Studio',()=>{if(live)openMeetsView('live');}),
   button('Open Star Trail',()=>{if(live)openMeetsView('star');}));
  if(typeof useMeetsPoints==='function'){
   const amount=el('input',null,{type:'number',min:'1',max:'65535',step:'1','aria-label':'Gotchi Points to add'});amount.value='50';
   const outcome=el('p',null,{role:'status','aria-live':'polite'});
   let pending=false;
   const change=async undo=>{
    if(pending||!live)return;
    pending=true;add.disabled=back.disabled=true;
    try{
     const r=await useMeetsPoints({amount:amount.valueAsNumber,undo});
     if(live)outcome.textContent=undo?'Game points restored to '+r.after+'.':'Added '+r.added+' to your game. New balance: '+r.after+'. Reopen the in-game status screen.';
    }catch(error){if(live)outcome.textContent=error.message;}
    finally{pending=false;if(live)add.disabled=back.disabled=false;}
   };
   const add=button('Add points to game',()=>void change(false)),back=button('Undo game points change',()=>void change(true));
   const check=typeof readMeetsPoints==='function'?button('Check game balance',()=>{
    if(pending||!live)return;
    try{outcome.textContent='Current in-game balance: '+readMeetsPoints()+' Gotchi Points.';}
    catch(error){outcome.textContent=error.message;}
   }):null;
   native.append(el('h4','Gotchi Points in your game'),
    el('p','Pause a running Fairy v057 or Magic v058 pet. This uses the existing Meets Studio points writer, saves a backup first, and supports Undo in that game session.'),
    field('Points to add',amount),add,back);
   if(check)native.append(check);
   native.append(outcome);
  }
  panel.append(native);
 }
 if(['ps','id','idl','fouru','fouruplus'].includes(id)){
  const section=el('section',null,{class:'companion-native','aria-label':'Original download inspection'});
  const file=el('input',null,{type:'file',accept:'.jpg,.jpeg,.bin,image/jpeg,application/octet-stream','aria-label':'Local original download file'});
  const message=el('p','Choose a local download to read its record metadata. A valid checksum is not proof of compatibility or installation.',{role:'status'});
  const result=el('div',null,{'aria-label':'Original download record'});let revision=0;
  file.addEventListener('change',()=>{revision++;result.replaceChildren();message.textContent='Ready to inspect this local file.';});
  const inspect=button('Inspect original download',async()=>{
   if(!live||inspect.disabled)return;const token=++revision,f=file.files?.[0];result.replaceChildren();
   if(!f||f.size>Math.min(16*1024*1024,COLOR_DOWNLOAD_MAX_BYTES)){message.textContent='Choose a supported local download no larger than 16 MiB.';return;}
   inspect.disabled=true;
   try{
    const bytes=new Uint8Array(await f.arrayBuffer());if(!live||token!==revision)return;
    const r=parseColorDownloadContainer(bytes,{model:id});
    result.append(el('h4',r.name||'Unnamed record'),el('p','ID: '+r.id+' · '+r.recordLength+' record bytes'),el('p','Record type: '+r.type+' · category: '+r.category),el('p','Selected workspace: '+d.name+' · '+r.container.toUpperCase()));
    message.textContent='Record checksum valid. Compatibility is unverified; nothing was sent, written or installed.'+(r.usedFallback?' Record length used a limited checksum fallback.':'');
   }catch(e){if(live&&token===revision)message.textContent='Download rejected: '+e.message;}
   finally{if(live)inspect.disabled=false;}
  });
  section.append(el('h3','Original download inspector'),el('span','Local inspection only',{class:'companion-badge'}),field('Choose an IR / NFC download',file),inspect,message,result);panel.append(section);
 }
 if(d.wire){
  const guide=actionGuide[id];
  const transfer=el('button','Transfer to Game',{type:'button','data-receipt-only':'true'}), help=el('p','',{id:'companion-transfer-status'});
  const receipt=el('p','',{class:'companion-lock-receipt',role:'status','aria-atomic':'true'});
  receipt.hidden=true;
  const action=select('Game transfer action',guide.map(x=>[x.key,x.title]));
  const choice=()=>guide.find(x=>x.key===action.value)??guide[0];
  const updateHelp=()=>{help.textContent=choice().fixture;receipt.hidden=true;receipt.textContent='';};
  action.addEventListener('change',updateHelp);updateHelp();
  transfer.setAttribute('aria-describedby',help.id);
  // This control explains the lock only; it cannot invoke an adapter or write a save.
  transfer.addEventListener('click',()=>{
   if(!live)return;
   const picked=choice();receipt.hidden=false;
   receipt.textContent=picked.title+': nothing was sent. '+picked.fixture+' Your game and backups were not changed.';
  });
  const block=el('section',null,{class:'companion-gate','aria-label':'Game transfer'});
  block.append(el('h3','Game transfer'),el('span','Locked (Needs Fixture)',{class:'companion-badge','data-mode':'locked'}),
   field('What do you want to send?',action),transfer,help,
   el('p','While locked, this button only explains what’s missing.'),receipt);
  panel.append(block);
 }
 panel.append(imagery,tabs,context,status,undoBox,content);
 root.replaceChildren(panel);root.hidden=false;
 const say=s=>{if(live)status.textContent=s;};
 const act=async fn=>{
  if(activeAction||!live)return;
  const token=generation,action={expected:snapshotView,isCurrent:()=>live&&token===generation};
  activeAction=action;
  try{await fn(action);}catch(e){if(action.isCurrent())say(e.message);}finally{activeAction=null;}
 };
 function showReceipt(next){
  if(!live)return;
  const hadFocus=!!document.activeElement&&undoBox.contains(document.activeElement);
  snapshotView=next;state=next.state;undoBox.hidden=!next.undoKind;
  undoBox.replaceChildren();
  if(next.undoKind){
   const undo=button(next.undoKind==='restore'?'Undo this restore':'Undo last Companion change',()=>act(async action=>{
    const result=await store.undo(next,action);if(!action.isCurrent())return;
    showReceipt(result);draw();say('Companion restored to its previous state. Pet save unchanged.');
    status.setAttribute('tabindex','-1');status.focus({preventScroll:true});
   }));
   const c=next.changes;
   const changes=[c.designs?'saved entries':null,c.log?'activity log':null,c.points?(c.points>0?'+':'')+c.points+' points or materials':null,
    c.slot?'virtual slot':null,c.notes?'notes':null].filter(Boolean);
   undoBox.append(el('p','Previous Companion state saved. Changed: '+changes.join(', ')+'. Your pet is unchanged.'),undo);
   if(hadFocus)undo.focus({preventScroll:true});
  }
 }
 const update=async fn=>{
  const action=activeAction;
  if(!action?.isCurrent()||!action.expected)throw Error('Companion workspace changed; reopen to review it.');
  const next=await store.updateWithUndo(fn,action.expected,action);
  if(!action.isCurrent())throw Error('Companion workspace changed.');
  showReceipt(next);return next.state;
 };
 const finish=['pluscolor','tamago','friends'].includes(id),smart=id==='smart',pix=['pix','pixparty'].includes(id),batchB=batchBTabs(id),nfc=['fouru','fouruplus'].includes(id);
 const finishTab={pluscolor:'Gotchi Bank',tamago:'Offline TamaTown',friends:'Bump Preview'}[id];
 const tabsFor=finish?['Catalog / Creator',finishTab,...(id==='pluscolor'?['Pet House']:id==='tamago'?['Figure Arcade']:id==='friends'?['Jewelry Studio']:[]),'Backup','Transfer Log']:smart?['Catalog / Creator','Original Cards','Station Drops','Backup','Transfer Log']:pix?['Catalog / Creator','Local Code Library','Backup','Transfer Log']:id==='on'?['App Park','Backup','Transfer Log']:nfc?['Catalog / Creator','Touch Spots','Pack Manager','Friend Profile','Backup','Transfer Log']:batchB??(id==='ps'?['Catalog / Creator','Shop / Mini-games','Virtual Cartridges','Station Packs','Backup','Transfer Log']:
   !d.wire?['Catalog / Creator','Backup','Transfer Log']:['Catalog','Backup','Transfer Log']);
 for(const [i,s] of tabsFor.entries()){
   const b=button(s,()=>{view=s;draw();});b.dataset.panel=s;tabs.append(b);
   b.addEventListener('keydown',e=>{
    const n={ArrowLeft:Math.max(0,i-1),ArrowRight:Math.min(tabsFor.length-1,i+1),Home:0,End:tabsFor.length-1}[e.key];
    if(n===undefined)return;e.preventDefault();view=tabsFor[n];draw();tabs.children[n].focus();
   });
 }
 async function log(kind,data){const item=await a.stagePayload(draftPayload(d,kind,data));return {...item,warnings:['Saved in Companion only. No guest transfer.']};}
 function draw(){if(!live)return;++generation;clearTimeout(gameTimer);content.replaceChildren();
  for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.panel===view));
  const [mode,description]=companionMode(id,view);
  context.replaceChildren(el('span',mode,{class:'companion-badge','data-mode':mode.startsWith('Virtual')?'virtual':mode.startsWith('Read')?'archive':'local'}),el('p',description));
  if(!state){content.append(el('p','Companion storage is not loaded.'));return;}
  if(view==='Backup')return showBackup();
  if(view==='Transfer Log'){if(!state.log.length)content.append(el('p','No Companion actions recorded.'));for(const r of state.log)content.append(el('p',r.recordKind+' · '+format(r)+' · Guest receipt: no · Persisted in guest: no · '+r.timestamp));return;}
  if(!d.wire)return showArchive();
  if(!d.available){content.append(el('p','Device registered. Its creator and catalog are not implemented in this build.'));return;}
  if((id==='paradise'&&view==='Egg Study')||(id==='ps'&&view==='Station Packs')){const token=generation;return (id==='paradise'?drawLabStudy:drawPsPacks)({content,state,el,button,select,field,say,act,update,log,draw,current:()=>live&&token===generation});}
  if(finish){const token=generation;return drawFinish({showReference,id,view,content,state,el,button,select,field,say,act,update,log,draw,current:()=>live&&token===generation});}
  if(smart||pix){const token=generation;return (smart?drawSmart:drawPix)({showReference,id,view,content,state,el,button,select,field,say,act,update,log,draw,current:()=>live&&token===generation});}
  if(nfc){const token=generation;return drawFourU({showReference,id,view,content,state,el,button,select,field,say,act,update,log,draw,current:()=>live&&token===generation});}
  if(id==='on'){const token=generation;return mountStationPreview(content,{
   showReference, saved:state.designs.filter(x=>x.type==='park-postcard').map(x=>x.id),
   onPreview:p=>act(async()=>{
    const r=await log('destination',{mode:'station-preview',id:p.id});if(!live||token!==generation)return;
    await update(v=>({...v,log:[r,...v.log].slice(0,100)}));
   }),
   onSave:record=>act(async()=>{
    const r=await log('item',{mode:'park-postcard',id:record.id});if(!live||token!==generation)return;
    await update(v=>{
     if(v.designs.some(x=>x.type==='park-postcard'&&x.id===record.id))throw Error('That local postcard is already saved.');
     return {...v,designs:[record,...v.designs],log:[r,...v.log].slice(0,100)};
    });
    if(live&&token===generation){say('Postcard saved in Companion only.');draw();}
   })
  });}
  if(batchB){const token=generation;return drawBatchB({showReference,id,view,content,state,el,button,select,field,say,act,update,log,draw,current:()=>live&&token===generation});}
  if(view==='Virtual Cartridges')return showPierces();
  if(view==='Shop / Mini-games')return showShop();
  showDesigner();
 }
 function showArchive(){
  const info=archive[id];if(!info)return;
  content.append(el('h3',d.name+' milestones'),el('p',info.stages.join(' → ')),el('p',info.examples.join(', ')),el('p',info.note),
      el('a','Official reference',{href:info.guide,rel:'noreferrer',target:'_blank'}));
  const growth=classicGrowthReference(id),lineup=el('ul',null,{'aria-label':growth.generation+' growth reference'});
  for(const row of growth.characters)lineup.append(el('li',row.stage+': '+row.names.join(', ')));
  content.append(el('h3',growth.generation+' documented character lineup'),lineup,
    el('p','Named regular stages; hidden characters and exact branching conditions vary by revision. See Bandai’s original chart for the full visual relationship.'),
    el('p',growth.careThresholdStatus),el('a','Official '+growth.generation+' growth chart',{href:growth.chart,target:'_blank',rel:'noreferrer'}));
  if(typeof readClassicCheckpoint==='function'){
   const checkpoint=el('p',null,{role:'status'});
   const refresh=button('Check game checkpoint',async()=>{
    if(!live||!checkpoint.isConnected)return;
    refresh.disabled=true;
    try {
     const saved=await readClassicCheckpoint();
     if(live&&checkpoint.isConnected)checkpoint.textContent=saved?
      'Last game checkpoint: '+new Date(saved).toLocaleString()+'. Nothing was changed.':
      'No checkpoint found for this game slot. Nothing was changed.';
    }catch{
     if(live&&checkpoint.isConnected)checkpoint.textContent='Could not read this game checkpoint. Nothing was changed.';
    }finally{if(live&&checkpoint.isConnected)refresh.disabled=false;}
   });
   content.append(refresh,checkpoint);
  }
  const guide=classicQuickGuide(id),quick=el('details',null,{class:'companion-classic-guide'});
  const steps=el('ul');
  for(const s of guide.steps){
   const li=el('li');li.append(el('strong',s.label+': '),document.createTextNode(s.detail));steps.append(li);
  }
  quick.append(el('summary',guide.label),el('p',guide.play),steps,el('a','Official care instructions',{href:guide.manual,target:'_blank',rel:'noreferrer'}));
  content.append(quick);
  const care=classicCare(id),stage=select('Observed life stage',stages.map(s=>[s,s]));
  const age=el('input',null,{type:'number',min:'0',max:'999'}),weight=el('input',null,{type:'number',min:'0',max:'9999'});
  const misses=el('input',null,{type:'number',min:'0',max:'999'}),report=el('p',null,{'aria-live':'polite'});
  const memo=el('textarea',null,{maxlength:'1000','aria-label':'Milestone notes'});memo.value=state.notes;
  content.append(el('p',care.game),el('a','Bandai growth chart',{href:care.chart,target:'_blank',rel:'noreferrer'}),
    el('p','Enter observations manually. The archive does not read the pet or predict evolution.'),
    field('Stage',stage),field('Observed age',age),field('Observed weight',weight),field('Care misses',misses),report,
    button('Record observation',()=>act(async()=>{
     const o=classicCare(id,{stage:stage.value,age:age.value===''?null:Number(age.value),weight:weight.value===''?null:Number(weight.value),misses:misses.value===''?0:Number(misses.value)});
     const row=o.stage+(o.age===null?'':' · age '+o.age)+(o.weight===null?'':' · weight '+o.weight)+' · observed misses '+o.misses;
     const next=await update(v=>{const notes=(v.notes?v.notes+'\n':'')+row;if(notes.length>1000)throw Error('Milestone notebook is full.');return {...v,notes};});
     if(!live||!memo.isConnected)return;memo.value=next.notes;report.textContent=row;say('Manual observation logged. Game unchanged.');
    })));
  content.append(field('Milestone notes',memo),button('Save notes',()=>act(async()=>{await update(v=>({...v,notes:memo.value}));say('Notes saved. Game unchanged.');})));
 }
 function showDesigner(){
  const base=select('Base',PS_CATALOG.map(x=>[x.id,x.title+' · '+x.kind]));
  const name=el('input',null,{maxlength:'32',placeholder:'Optional design name','aria-label':'Pocket Designer name'});
  const c1=el('input',null,{type:'color'}),c2=el('input',null,{type:'color'});
  const patt=select('Pattern',[['plain','Plain'],['dots','Dots'],['stripe','Stripes']]);
  const top1=select('First topping',[['','None'],...Object.keys(TOPPINGS).map(x=>[x,x])]),top2=select('Second topping',[['','None'],...Object.keys(TOPPINGS).map(x=>[x,x])]);
  const extras=el('div');extras.append(field('Topping 1',top1),field('Topping 2',top2));
  const surface=el('canvas',null,{width:'8',height:'8','aria-label':'Pixel preview'});const caption=el('p');let design;
  function preview(){try{
   design=createDesign({id:base.value,name:name.value.trim()||undefined,baseColor:c1.value,patternColor:c2.value,pattern:patt.value,toppings:[top1.value,top2.value].filter(Boolean)});
   const ctx=surface.getContext('2d');if(ctx){ctx.clearRect(0,0,8,8);design.pixels.forEach((r,y)=>r.forEach((v,x)=>{if(v){ctx.fillStyle=v;ctx.fillRect(x,y,1,1);}}));}caption.textContent=design.name+' · '+design.kind;
  }catch(e){design=null;caption.textContent=e.message;}}
  function choose(){const item=PS_CATALOG.find(x=>x.id===base.value);showReference('design',item.id);[c1.value,c2.value]=item.palette;top1.value=top2.value='';extras.hidden=!['meal','snack'].includes(item.kind);preview();}
  base.addEventListener('change',choose);for(const x of [name,c1,c2,patt,top1,top2])x.addEventListener('input',preview);choose();
  const saved=select('Saved Pocket Designer design',[]),stale=()=>Error('The design shelf changed. Reopen Companion to review it.');
  let selected=null;
  const refreshShelf=(keep='')=>{
   saved.replaceChildren(option('','Choose a saved design'));
   state.designs.forEach((record,index)=>{
    try{const d=createDesign(record);saved.append(option(String(index),d.name+' · '+d.kind));}catch{}
   });
   saved.value=[...saved.options].some(x=>x.value===keep)?keep:'';
   selected=saved.value===''?null:{index:Number(saved.value),record:state.designs[Number(saved.value)]};
   replace.disabled=!selected;
  };
  const persist=(source=null)=>act(async()=>{
   if(!design)throw Error('Complete the design first.');
   const {pixels,...record}=design;
   if(source&&JSON.stringify(record)===JSON.stringify(source.record)){say('This design is unchanged.');return;}
   const r=await log('design',record);
   if(!live||!surface.isConnected)return;
   await update(v=>{
    if(source){
     if(JSON.stringify(v.designs[source.index])!==JSON.stringify(source.record))throw stale();
     return {...v,designs:v.designs.map((d,i)=>i===source.index?record:d),log:[r,...v.log].slice(0,100)};
    }
    if(v.designs.length>=100)throw Error('Design shelf is full. Sell or back up a design first.');
    return {...v,designs:[record,...v.designs],log:[r,...v.log].slice(0,100)};
   });
   if(live&&surface.isConnected){
    refreshShelf(source?String(source.index):'');
    say(source?'Saved changes to this local design.':'Design saved in Pocket Designer only.');
   }
  });
  const replace=button('Update selected design',()=>{if(selected)return persist(selected);});replace.disabled=true;
  saved.addEventListener('change',()=>{
   if(!saved.value){selected=null;replace.disabled=true;return;}
   const index=Number(saved.value),record=state.designs[index],draft=createDesign(record);
   base.value=draft.id;choose();name.value=draft.name;
   c1.value=draft.baseColor;c2.value=draft.patternColor;patt.value=draft.pattern;
   top1.value=draft.toppings[0]??'';top2.value=draft.toppings[1]??'';
   selected={index,record};replace.disabled=false;preview();
  });
  refreshShelf();
  content.append(el('h3','Design Studio'),el('p','Pick a base and personalize it. Reopen a saved design to edit it or save a separate copy.'),field('Saved designs',saved),field('Base',base),field('Name',name),field('Base color',c1),field('Accent color',c2),field('Pattern',patt),extras,surface,caption,
   button('Save local design',()=>persist()),replace);

 }
 function showPierces(){
  const list=select('Simulated Pierce',[['','Empty slot'],...PS_PIERCES.map(x=>[x.id,x.title])]);list.value=state.slot??'';
  const show=()=>showReference('pierce',list.value);list.addEventListener('change',show);show();
  content.append(el('p','This only changes the Companion drawer, not the P’s game.'),field('Virtual slot',list),
   button('Change local slot',()=>act(async()=>{const slot=requirePierce(list.value||null), previous=state.slot;if(previous===slot)return;
    if(previous!==null&&slot!==null&&!confirm('Replace the local Pierce selection? No game data changes.'))return;
    const r=await log('cartridge',{action:'pierce',slot});await update(v=>{if(v.slot!==previous)throw Error('Slot changed in another tab. Reopen Companion.');return {...v,slot,log:[r,...v.log].slice(0,100)};});say('Local slot updated.');draw();})));
 }
 function showShop(){
  content.append(el('p','Companion points: '+state.coins));
  state.designs.forEach((draft,index)=>{let item;try{item=createDesign(draft);}catch{return;}
   content.append(button('Sell '+item.name+' · +'+item.price,()=>act(async()=>{const r=await log('item',{name:item.name,sale:item.price});
    await update(v=>{if(JSON.stringify(v.designs[index])!==JSON.stringify(draft))throw Error('Design list changed in another tab. Reopen Companion.');return {...v,coins:Math.min(999999,v.coins+item.price),designs:v.designs.filter((_,i)=>i!==index),log:[r,...v.log].slice(0,100)};});say('Points added to Companion only.');draw();})));
  });
  const game=el('section');content.append(game);
  const glyph=['♥','★','●','◆'];
  function start(mode){clearTimeout(gameTimer);game.replaceChildren();const current=generation,g=createGame(mode);
   const prompt=el('p','Remember: '+g.sequence.map(n=>glyph[n]).join(' '));game.append(prompt);
   gameTimer=setTimeout(()=>{if(!live||current!==generation)return;prompt.textContent='Repeat the pattern.';glyph.forEach((s,i)=>game.append(button(s,()=>act(async()=>{
    if(current!==generation||!game.isConnected)return;const outcome=g.tap(i);if(outcome.status==='closed')return;
    if(outcome.status==='continue'){prompt.textContent='Correct. Keep going.';return;}
    if(outcome.reward){const r=await log('mini-game',{mode,reward:outcome.reward});await update(v=>({...v,coins:Math.min(999999,v.coins+outcome.reward),log:[r,...v.log].slice(0,100)}));say('Won '+outcome.reward+' Companion points.');draw();}
    else prompt.textContent='Miss. Try again.';
   }))));},mode==='rhythm'?1600:2200);
  }

  function memory(){
   clearTimeout(gameTimer);
   const token=generation, ladder=createMemoryLadder(), body=el('div');
   game.replaceChildren(el('h3','Tama Friends Memory'),el('p','Three patterns, at your own pace. Rewards stay in Pocket Designer.'),body);
   const active=()=>live&&token===generation&&body.isConnected;
   const names=['Heart','Star','Circle','Diamond'];
   function render(v,focus){
    if(!active())return;body.replaceChildren();
    const feedback=v.status==='lost'?'Pattern missed. No points awarded.':v.status==='won'?'All three patterns complete.':
     'Round '+v.level+'/3 · '+(v.status==='study'?'Study the pattern, then hide it.':v.index+'/'+v.length+' correct');
    body.append(el('p',feedback,{role:'status'}));
    let first;
    if(v.status==='study'){
     body.append(el('p',v.sequence.map(i=>glyph[i]).join(' '),{class:'companion-memory-pattern','aria-label':v.sequence.map(i=>names[i]).join(', ')}));
     first=button('Hide pattern and start',()=>render(ladder.ready(),true));body.append(first);
    }else if(v.status==='recall'){
     names.forEach((name,i)=>{const b=button(glyph[i]+' '+name,()=>{
      const next=ladder.tap(i);
      if(next.status==='recall'){body.querySelector('[role=status]').textContent='Round '+next.level+'/3 · '+next.index+'/'+next.length+' correct';}
      else render(next,true);
     });first??=b;body.append(b);});
    }else if(v.status==='lost'){
     first=button('Try a new memory game',memory);body.append(first);
    }else{
     let awarded=false;
     first=button('Claim 16 Companion points',()=>act(async()=>{
      if(!active()||awarded)return;
      first.disabled=true;
      try{
       const r=await log('mini-game',{mode:'memory-ladder',rounds:3,reward:v.reward});
       if(!active())return;
       await update(x=>({...x,coins:Math.min(999999,x.coins+v.reward),log:[r,...x.log].slice(0,100)}));
       awarded=true;if(active()){say('Won 16 Companion points.');draw();}
      }finally{if(!awarded)first.disabled=false;}
     }));body.append(first);
    }
    if(focus)first?.focus();
   }
   render(ladder.view(),true);
  }
  content.append(button('Dream sequence · local',()=>start('rhythm')),button('Tama Friends memory · local',memory));
 }
 function showBackup(){
  const f=el('input',null,{type:'file',accept:'.json,application/json','aria-label':'Companion backup file'});
  const info=el('p','These backups contain Companion records only. Use the game’s existing Save & backups panel for the pet.');
  content.append(info,button('Download Companion backup',()=>act(async()=>{const snap=await a.createSnapshot();if(!live)return;const u=URL.createObjectURL(new Blob([JSON.stringify(snap)],{type:'application/json'}));revoke.push(u);const l=el('a',null,{href:u,download:'tama-companion-'+id+'.json'});l.click();say('Companion backup exported.');})),f,
   button('Review and restore',()=>act(async action=>{const file=f.files?.[0];if(!file||file.size>125000)throw Error('Choose a Companion JSON backup under 125 kB.');
    const expected=action.expected;
    const raw=await file.text();if(!action.isCurrent()||!f.isConnected)return;
    let b;
    try{b=JSON.parse(raw);}catch{throw Error('This file is not a valid Companion JSON backup.');}
    const next=reviewCompanionBackup(b,{deviceId:id,scope});
    if(id==='pluscolor'||id==='tamago')validateFinishBackup(id,next);
    if(id==='friends')validateFriendsBackup(next);
    if(id==='on')validateParkBackup(next);
    if(!d.wire&&(next.designs.length||next.slot!==null))throw Error('This model has no Companion draft or cartridge records.');
    if(smart)validateSmartBackup(next);
    if(pix)validatePixBackup(id,next.designs);
    if(nfc)validateNfcBackup(id,next.designs);
    if(batchB)validateBatchBBackup(id,next.designs);
    if(id==='ps'){next.designs.forEach(x=>x?.type==='ps-pack-preview'?validatePsPreview(x):createDesign(x));requirePierce(next.slot);}
    const previous=expected.state;
    if(JSON.stringify(previous)===JSON.stringify(next)){say('This Companion backup already matches. Nothing changed.');return;}
    const delta=[
     'Saved entries '+previous.designs.length+' → '+next.designs.length,
     'activity entries '+previous.log.length+' → '+next.log.length,
     ...(previous.coins!==next.coins?['local balance '+previous.coins+' → '+next.coins]:[]),
     ...(previous.slot!==next.slot?['virtual slot changes']:[]),
     ...(previous.notes!==next.notes?['local notes change']:[])
    ];
    if(!confirm('Restore Companion only? '+delta.join('; ')+'. The pet save is untouched.'))return;
    const restored=await store.restoreWithUndo(b,expected,action);
    if(!action.isCurrent())return;
    showReceipt(restored);draw();say('Companion restored. Pet save unchanged.');

   })));
 }
 panel.addEventListener('toggle',()=>{if(panel.open)void act(async()=>{const next=await store.readView();if(live){showReceipt(next);draw();}});});
 draw();
 return ()=>{live=false;++generation;clearTimeout(gameTimer);for(const u of revoke)URL.revokeObjectURL(u);revoke=[];root.replaceChildren();root.hidden=true;};
}
