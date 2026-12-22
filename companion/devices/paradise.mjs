// Local Companion only. These are original designs, not Paradise save records.
export const labTemplates=Object.freeze({
  kite:['Outside toy','00010000','00121000','01222100','00121000','00010000','00001000','00010000','00100000'],
  ufo:['Outside toy','00000000','00111100','01222210','11111111','12222221','01111110','00100100','00000000'],
  planter:['Deco','00100000','00101000','00012000','00010000','01111110','01222210','00122100','00111100'],
  lantern:['Deco','00011000','00100100','00111100','01222210','01222210','01222210','00111100','00000000']
});
export const labColors=Object.freeze({mint:'#3fb99a',rose:'#db6a9e',sky:'#67a4e1',gold:'#ffd36d',violet:'#9a7acb',cream:'#fff0cb'});
export const labJobs=Object.freeze([
 ['fossils','Dig for Fossils','Tap only the fossil.',['Stone','Fossil','Leaf'],1],
 ['factory','Food Factory','Reject the burned food.',['Fresh roll','Warm cake','Burnt toast'],2],
 ['ufo','Charge UFO','Connect the ready battery.',['Empty','Ready','Broken'],1],
 ['documents','Organize Documents','Pick the folder labeled Lab.',['Garden','Shop','Lab'],2],
 ['clean','Clean Items','Pick the item that needs cleaning.',['Dirty toy','Clean bowl','New kite'],0],
 ['watch','Watch Hanatchi','Spot Hanatchi in the log.',['Hanatchi','Cloud','Leaf'],0],
 ['hide','Hide & Seek','Find the egg hiding under a leaf.',['Stone','Leaf','Cloud'],1],
 ['pet','Petting rhythm','Finish the three-step tap pattern.',['Tap, rest, tap','Rest, rest, tap','Tap, tap, rest'],0],
 ['whatsup',"What’s Up?",'Find what is above the garden.',['Rock','Root','Cloud'],2],
 ['fluffy','Fluffy Catch','Collect eggs as you float across the sky.',[],0],
 ['tree','Egg Tree','Help Shirotamas bounce safely to the egg tree.',[],0]
].map(row=>Object.freeze([row[0],row[1],row[2],Object.freeze(row[3]),row[4]])));
export function makeLabCraft({template,base,accent,name}){
  if(!Object.hasOwn(labTemplates,template)||!Object.hasOwn(labColors,base)||!Object.hasOwn(labColors,accent))throw Error('Choose a Lab template and two colors.');
  if(typeof name!=='string'||!name.trim()||name.trim().length>48)throw Error('Enter a name of 1 to 48 characters.');
  return {template,base,accent,name:name.trim(),category:labTemplates[template][0]};
}
export function labPackPreview(text){
  if(typeof text!=='string'||text.length>32768)throw Error('Choose a Companion JSON pack under 32 KB.');
  let p;try{p=JSON.parse(text)}catch{throw Error('Invalid Companion JSON.')}
  const short=(v,n)=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=n;
  if(!p||p.format!=='tama-all-paradise-lab-v1'||Object.keys(p).some(k=>!['format','title','items'].includes(k))||!short(p.title,60)||!Array.isArray(p.items)||!p.items.length||p.items.length>40)throw Error('Choose a Paradise Companion pack, not a ROM or game save.');
  const items=p.items.map(item=>{
    if(!item||Object.keys(item).some(k=>!['name','category','neonOnly'].includes(k))||!short(item.name,48)||!['Outside toy','Deco'].includes(item.category)||(item.neonOnly!==undefined&&typeof item.neonOnly!=='boolean'))throw Error('Invalid Lab item metadata.');
    return {name:item.name.trim(),category:item.category,neonOnly:item.neonOnly===true};
  });
  if(new Set(items.map(x=>x.name.normalize('NFC').toLowerCase())).size!==items.length)throw Error('Pack item names must be unique.');
  return {title:p.title.trim(),items};
}
export const labCatalog=Object.freeze([
 ['Party Tiara','Deco'],['Impressive Beard','Deco'],['Royal Cape','Deco'],['Luxury Bath','Deco']
]);

// Deterministic local rounds; seeds are for replay, not stock game RNG.
export function createLabJob(kind,seed){
 if(!['fossils','factory'].includes(kind)||!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('Invalid Lab job.');
 let rng=seed>>>0,attempts=0,score=0,status='playing';
 const next=n=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return Math.floor(rng/0x100000000*n);};
 const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=next(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;};
 const dig=kind==='fossils', opened=Array(12).fill(null);
 const fossil=dig?new Set(shuffle(Array.from({length:12},(_,i)=>i)).slice(0,3)):null;
 const foods=['Roll','Cake','Toast','Bun'];
 const trays=dig?[]:shuffle([true,true,true,true,false,false,false,false]).map(burnt=>({burnt,name:foods[next(4)]}));
 const neighbors=i=>[i-4,i+4,i%4===0?-1:i-1,i%4===3?-1:i+1].filter(j=>j>=0&&j<12);
 const view=()=>({
  kind,status,attempts,score,limit:dig?7:8,
  ...(dig?{tiles:[...opened]}:{tray:status==='playing'?{...trays[attempts]}:null}),
  reward:status==='won'?(dig?6:5):0
 });
 function action(choice){
  if(status!=='playing')return {...view(),feedback:'Round finished.'};
  let feedback;
  if(dig){
   if(!Number.isInteger(choice)||choice<0||choice>=opened.length||opened[choice]!==null)return {...view(),feedback:'Choose an unopened tile.'};
   const found=fossil.has(choice);
   opened[choice]=found?'fossil':neighbors(choice).filter(i=>fossil.has(i)&&opened[i]===null).length;
   for(let i=0;i<opened.length;i++)if(Number.isInteger(opened[i]))opened[i]=neighbors(i).filter(j=>fossil.has(j)&&opened[j]===null).length;
   if(found)score++;
   feedback=found?'You found a fossil.':'The number shows unopened fossils directly beside this tile.';
   attempts++;
   if(score===3)status='won';else if(attempts===7)status='lost';
  }else{
   if(!['serve','reject'].includes(choice))return {...view(),feedback:'Choose Serve or Reject.'};
   const correct=trays[attempts].burnt===(choice==='reject');
   if(correct)score++;
   feedback=correct?'Correct.':'Missed that tray.';
   if(++attempts===8)status=score>=7?'won':'lost';
  }
  return {...view(),feedback};
 }
 return Object.freeze({view,action});
}

// Six batteries; each chosen target has exactly one three-battery solution.
export function createUfoJob(seed){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('Invalid Lab job.');
 let rng=seed>>>0;
 const next=n=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return Math.floor(rng/0x100000000*n);};
 const cells=Array.from({length:6},(_,i)=>2*i+1+next(5));
 for(let i=5;i>0;i--){const j=next(i+1);[cells[i],cells[j]]=[cells[j],cells[i]];}
 const totals=new Map();
 for(let i=0;i<4;i++)for(let j=i+1;j<5;j++)for(let k=j+1;k<6;k++){
  const sum=cells[i]+cells[j]+cells[k];totals.set(sum,(totals.get(sum)??0)+1);
 }
 const unique=[...totals].filter(([,n])=>n===1).map(([total])=>total);
 // If all sums are tied, use a known solvable set.
 if(!unique.length){cells.splice(0,6,2,3,5,8,12,16);unique.push(19);}
 const target=unique[next(unique.length)], chosen=new Set();
 let status='playing';
 const view=()=>({status,cells:[...cells],chosen:[...chosen],target,attempts:chosen.size,
  score:[...chosen].reduce((sum,i)=>sum+cells[i],0),reward:status==='won'?7:0});
 function action(x){
  let feedback='';
  if(status!=='playing')feedback='Round finished.';
  else if(x==='launch'){
   if(chosen.size!==3)feedback='Choose exactly three batteries first.';
   else{
    status=view().score===target?'won':'lost';
    feedback=status==='won'?'Launch successful.':'The charge did not match the target.';
   }
  }else if(Number.isInteger(x)&&x>=0&&x<6){
   if(chosen.has(x))chosen.delete(x);
   else if(chosen.size<3)chosen.add(x);
   else feedback='Unplug a battery before selecting another.';
  }
  return {...view(),feedback};
 }
 return Object.freeze({view,action});
}

// Original paper-sorting job, not a reconstruction of the stock Lab protocol.
const labDocuments=Object.freeze([
 ['Egg hatch notes','garden'],['Pond water chart','garden'],['Seedling checklist','garden'],
 ['Toy repair ticket','workshop'],['Paint inventory','workshop'],['Bench safety checklist','workshop']
].map(([title,folder])=>Object.freeze({title,folder})));
export function createDocumentJob(seed){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('Invalid Lab job.');
 let rng=seed,score=0,attempts=0,status='playing';
 const stack=[...labDocuments];
 for(let i=stack.length-1;i>0;i--){
  rng=(Math.imul(rng,1664525)+1013904223)>>>0;
  const j=Math.floor(rng/0x100000000*(i+1));
  [stack[i],stack[j]]=[stack[j],stack[i]];
 }
 const view=()=>({status,score,attempts,document:status==='playing'?stack[attempts].title:null,reward:status==='won'?6:0});
 function action(folder){
  if(status!=='playing')return {...view(),feedback:'Round finished.'};
  if(folder!=='garden'&&folder!=='workshop')return {...view(),feedback:'Choose Garden or Workshop.'};
  const correct=stack[attempts].folder===folder;
  if(correct)score++;
  if(++attempts===stack.length)status=score>=5?'won':'lost';
  return {...view(),feedback:correct?'Filed correctly.':'That report belongs in the other folder.'};
 }
 return Object.freeze({view,action});
}

// Original three-board Companion challenge, with no guest inventory access.
const cleaningItems=Object.freeze(['Outside kite','Garden planter','Lab lantern']);
export function createCleaningJob(seed){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('Invalid Lab job.');
 let rng=seed,item=0,status='playing',score=0,attempts=0;
 const used=new Set();
 function makeBoard(){
  const cells=['dust','dust','mud','decal','decal','clear','clear','clear','clear'];
  for(let i=cells.length-1;i>0;i--){
   rng=(Math.imul(rng,1664525)+1013904223)>>>0;
   const j=Math.floor(rng/0x100000000*(i+1));
   [cells[i],cells[j]]=[cells[j],cells[i]];
  }
  return cells;
 }
 let cells=makeBoard();
 const dirty=x=>x==='dust'||x==='mud';
 const view=()=>({status,score,attempts,item,itemName:cleaningItems[item],
  spots:[...cells],used:[...used],reward:status==='won'?8:0});
 function action(tile){
  if(status!=='playing')return {...view(),feedback:'Round finished.'};
  if(!Number.isInteger(tile)||tile<0||tile>=cells.length||used.has(tile))return {...view(),feedback:'Choose an untouched tile.'};
  used.add(tile);attempts++;
  let feedback;
  if(dirty(cells[tile])){
   cells[tile]='cleaned';score++;feedback='Spot cleaned.';
   if(!cells.some(dirty)){
    if(item===cleaningItems.length-1){status='won';feedback='All three items are clean.';}
    else{item++;cells=makeBoard();used.clear();feedback='Item clean. Next: '+cleaningItems[item]+'.';}
   }
  }else{
   feedback=cells[tile]==='decal'?'Leave the printed decals alone.':'That spot was already clear.';
   if(attempts-score>1)status='lost';
  }
  return {...view(),feedback};
 }
 return Object.freeze({view,action});
}

// Original face art and scoring. Layout inspiration: Bandai My Lab manual, p. 21.
export const watchFaces=Object.freeze({
 smile:Object.freeze(['◕‿◕','smile']), surprised:Object.freeze(['◕○◕','round mouth']),
 flat:Object.freeze(['◕─◕','straight mouth']), grin:Object.freeze(['◕△◕','triangle mouth'])
});
export function createWatchJob(seed){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('Invalid Lab job.');
 let rng=seed,attempts=0,score=0,cursor=0,status='playing';
 const keys=Object.keys(watchFaces);
 function next(n){rng=(Math.imul(rng,1664525)+1013904223)>>>0;return Math.floor(rng/0x100000000*n);}
 function newRow(){
  const base=next(keys.length), odd=(base+1+next(keys.length-1))%keys.length;
  const faces=Array(5).fill(keys[base]);faces[next(faces.length)]=keys[odd];return faces;
 }
 let faces=newRow();
 const view=()=>({status,attempts,score,cursor,faces:[...faces],reward:status==='won'?7:0});
 function action(choice){
  if(status!=='playing')return {...view(),feedback:'Round finished.'};
  let feedback='';
  if(choice==='move')cursor=(cursor+1)%faces.length;
  else if(Number.isInteger(choice)&&choice>=0&&choice<faces.length)cursor=choice;
  else if(choice==='confirm'){
   const correct=faces.filter(face=>face===faces[cursor]).length===1;
   if(correct)score++;
   feedback=correct?'Different face found.':'That face matched the others.';
   if(++attempts===4)status=score>=3?'won':'lost';
   else{faces=newRow();cursor=0;}
  }
  return {...view(),feedback};
 }
 return Object.freeze({view,action});
}

// Untimed original Garden memory game. The cover array never exposes the hidden slot.
const gardenCovers=Object.freeze([6,8,9]);
export function createHideJob(seed){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('Invalid Lab job.');
 let rng=seed,attempts=0,score=0,status='playing',phase='peek';
 const next=n=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return Math.floor(rng/0x100000000*n);};
 let spot=next(gardenCovers[0]);
 const view=()=>({status,attempts,score,phase,
  covers:gardenCovers[attempts]??null,visibleEgg:phase==='peek'?spot:null,reward:status==='won'?6:0});
 function action(choice){
  if(status!=='playing')return {...view(),feedback:'Round finished.'};
  if(phase==='peek'){
   if(choice==='hide'){phase='seek';return {...view(),feedback:'The egg is hidden.'};}
   return {...view(),feedback:'Hide the egg before selecting a leaf.'};
  }
  if(!Number.isInteger(choice)||choice<0||choice>=gardenCovers[attempts])return {...view(),feedback:'Choose a leaf.'};
  const lastSpot=spot,correct=choice===lastSpot;
  if(correct)score++;
  if(++attempts===gardenCovers.length){status=score>=2?'won':'lost';phase='done';}
  else{spot=next(gardenCovers[attempts]);phase='peek';}
  return {...view(),feedback:correct?'Egg found.':'The egg was under leaf '+(lastSpot+1)+'.'};
 }
 return Object.freeze({view,action});
}

// Original self-paced pat/rest rhythm. No timers, audio permission, or guest clock.
const patLengths=Object.freeze([3,4,5]);
export function createPetRhythm(seed){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('Invalid Lab job.');
 let rng=seed,attempts=0,score=0,status='playing',phase='listen';
 const next=n=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return Math.floor(rng/0x100000000*n);};
 function phrase(n){
  const beats=['pat','rest',...Array.from({length:n-2},()=>next(2)?'pat':'rest')];
  for(let i=beats.length-1;i>0;i--){const j=next(i+1);[beats[i],beats[j]]=[beats[j],beats[i]];}
  return beats;
 }
 let beats=phrase(patLengths[0]),input=[],preview=0;
 const view=()=>({status,attempts,score,phase,preview,input:[...input],
  length:beats.length,beat:phase==='listen'&&preview>0?beats[preview-1]:null,reward:status==='won'?6:0});
 function action(choice){
  let feedback='';
  if(status!=='playing')feedback='Round finished.';
  else if(phase==='listen'){
   if(choice==='cue')preview=Math.min(beats.length,preview+1);
   else if(choice==='again')preview=0;
   else if(choice==='start'&&preview===beats.length)phase='repeat';
   else feedback='Step through each beat before repeating.';
  }else if(choice==='pat'||choice==='rest'){
   input.push(choice);
   if(input.length===beats.length){
    const correct=input.every((x,i)=>x===beats[i]);
    if(correct)score++;
    feedback=correct?'Rhythm matched.':'That rhythm was different.';
    if(++attempts===patLengths.length){phase='done';status=score>=2?'won':'lost';}
    else{beats=phrase(patLengths[attempts]);input=[];preview=0;phase='listen';}
   }
  }else feedback='Choose Pat or Rest.';
  return {...view(),feedback};
 }
 return Object.freeze({view,action});
}

// Bandai's My Lab manual (p. 10) describes listening behind a curtain.
// These tones, captions, and feelings are original Companion content.
export const gardenMoods=Object.freeze([
 ['Happy','Three notes move upward.',[330,440,550]],
 ['Sad','Three notes move downward.',[440,330,220]],
 ['Surprised','Three short notes stay at the same high pitch.',[660,660,660]]
].map(([label,text,tone])=>Object.freeze({label,text,tone:Object.freeze(tone)})));
export function createGardenMood(seed){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('Invalid Lab job.');
 let rng=seed,attempts=0,score=0,cursor=0,status='playing',heard=false;
 const next=n=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return Math.floor(rng/0x100000000*n);};
 const rounds=[0,1,2];
 for(let i=2;i>0;i--){const j=next(i+1);[rounds[i],rounds[j]]=[rounds[j],rounds[i]];}
 rounds.push((rounds[2]+1+next(2))%3);
 const view=()=>({status,attempts,score,cursor,heard,
  cue:heard&&status==='playing'?gardenMoods[rounds[attempts]]:null,reward:status==='won'?6:0});
 function action(choice){
  if(status!=='playing')return {...view(),feedback:'Round finished.'};
  let feedback='';
  if(choice==='cue')heard=true;
  else if(!heard)feedback='Play the sound or read the silent clue first.';
  else if(choice==='move')cursor=(cursor+1)%gardenMoods.length;
  else if(Number.isInteger(choice)&&choice>=0&&choice<gardenMoods.length)cursor=choice;
  else if(choice==='confirm'){
   const correct=cursor===rounds[attempts];if(correct)score++;
   feedback='The Tama was '+gardenMoods[rounds[attempts]].label.toLowerCase()+'.'+(correct?' Good guess!':'');
   heard=false;cursor=0;
   if(++attempts===rounds.length)status=score>=3?'won':'lost';
  }
  return {...view(),feedback};
 }
 return Object.freeze({view,action});
}

// Explicit user gesture only. A short cue owns and closes its own audio context.
export function playGardenTone(tone,onFailure,Audio=globalThis.AudioContext??globalThis.webkitAudioContext){
 if(!Audio){onFailure();return ()=>{};}
 let ctx,closed=false,deadline;
 const stop=()=>{
  if(!ctx||closed)return;closed=true;clearTimeout(deadline);
  try{Promise.resolve(ctx.close()).catch(()=>{});}catch{}
 };
 try{
  ctx=new Audio();
  const resume=ctx.resume();
  deadline=setTimeout(()=>{if(!closed){stop();onFailure();}},1000);
  const t=ctx.currentTime+.025;
  tone.forEach((pitch,i)=>{
   const osc=ctx.createOscillator(),gain=ctx.createGain(),start=t+i*.15;
   osc.type='sine';osc.frequency.value=pitch;
   gain.gain.setValueAtTime(.001,start);
   gain.gain.exponentialRampToValueAtTime(.08,start+.015);
   gain.gain.exponentialRampToValueAtTime(.001,start+.10);
   osc.connect(gain);gain.connect(ctx.destination);
   if(i===tone.length-1)osc.onended=stop;
   osc.start(start);osc.stop(start+.12);
  });
  Promise.resolve(resume).catch(()=>{if(!closed){stop();onFailure();}});
 }catch{stop();onFailure();}
 return stop;
}

// Original, untimed Companion adaptation: each advance is one sky column.
export function createFluffyCatch(seed){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('Invalid Lab job.');
 const levels=['Low','Middle','High'], columns=[];
 let rng=seed, altitude=1, attempts=0, score=0;
 for(let i=0;i<6;i++){
  rng=(Math.imul(rng,1664525)+1013904223)>>>0;
  columns.push(Math.floor(rng/0x100000000*3));
 }
 // A fully successful route is always reachable in one step per egg.
 for(let i=1;i<6;i++){
  const previous=columns[i-1];columns[i]=Math.min(previous+1,Math.max(previous-1,columns[i]));
 }
 const view=()=>({altitude,levels:Object.freeze([...levels]),egg:columns[attempts]??null,attempts,score,
  status:attempts<6?'playing':score>=4?'won':'lost',reward:attempts===6&&score>=4?6:0});
 function action(direction){
  if(attempts===6||!['rise','glide','sink'].includes(direction))return {...view(),feedback:''};
  altitude=Math.max(0,Math.min(2,altitude+(direction==='rise'?1:direction==='sink'?-1:0)));
  const caught=altitude===columns[attempts++];
  if(caught)score++;
  return {...view(),feedback:caught?'Egg caught.':'Egg missed.'};
 }
 return Object.freeze({view,action});
}

// Original local adaptation of Egg Tree: line up the pad before each bounce.
export function createEggTree(seed){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('Invalid Lab job.');
 const lanes=['Far left','Left','Center','Right','Far right'], route=[];
 let pad=2, score=0, attempts=0, rng=seed;
 for(let i=0;i<6;i++){
  rng=(Math.imul(rng,1664525)+1013904223)>>>0;
  route.push(Math.floor(rng/0x100000000*5));
 }
 const view=()=>({pad,lanes:[...lanes],landing:route[attempts]??null,score,attempts,
  status:attempts<6?'playing':score>=5?'won':'lost',reward:attempts===6&&score>=5?7:0});
 function action(move){
  let feedback='';
  if(attempts===6)return {...view(),feedback};
  if(move==='left'||move==='right'){
   pad=Math.min(4,Math.max(0,pad+(move==='left'?-1:1)));
  }else if(move==='bounce'){
   const caught=pad===route[attempts++];
   if(caught)score++;
   feedback=caught?'Safe bounce. Egg collected.':'Shirotama missed the pad.';
  }
  return {...view(),feedback};
 }
 return Object.freeze({view,action});
}

// Standalone Playroom: isolated synthetic profile, no stock acceptance.
export const editions=Object.freeze(['Land','Water','Sky','Jade Forest','Tropics','Glacier','Neon Planets'])
export const missingV53=Object.freeze([
  'Approved running-core UART bridge',
  'Verified connection-screen signal for edition and action',
  'Authorized stock fixture'
])
export const paradiseActions=Object.freeze(['Send Item','Playdate','Send Food','Lab Invite','Breeding preview','Lab / Researcher item','Shop / Microscope preview','Replay diff'])
export function checkParadise(a,b,action){
  if(!editions.includes(a)||a!==b)throw Error('EDITION_MISMATCH')
  if(!paradiseActions.includes(action))throw Error('UNKNOWN_ACTION')
  if(['Send Food','Lab Invite'].includes(action)&&a!=='Neon Planets')throw Error('NEON_ONLY')
}

export function assertParadiseReady(expected, observed){
  checkParadise(expected.edition,observed?.edition,expected.action)
  if(observed.action!==expected.action||observed.screen!=='waiting-for-peer'||
     observed.fixture!=='paradise-synthetic-v1'||observed.role!==expected.role)
    throw Error('NATIVE_READINESS_UNVERIFIED')
}
