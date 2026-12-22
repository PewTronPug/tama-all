const categories=['character','food','room','item','game','destination','clothing'];
const deep=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(deep);Object.freeze(x);}return x;};
export const profiles=deep({
 fouru:{format:'companion-4u-v1',cards:[['retro','1996 Vintage'],['stage','Aikatsu!'],['holiday','18th Anniversary Christmas']],kinds:[...categories]},
 fouruplus:{format:'companion-4uplus-v1',cards:[['spring-plus','Spring Garden+'],['parade-plus','Parade+']],kinds:[...categories,'plus-destination']}
});
export function requireProfile(model){if(!Object.hasOwn(profiles,model))throw Error('Not a 4U-family Companion profile.');return profiles[model];}
export function inspectPack(model,text){
 const profile=requireProfile(model), plain=(x,n)=>typeof x==='string'&&x.trim()&&x.trim().length<=n;
 if(typeof text!=='string'||text.length>32768)throw Error('Choose a Companion JSON under 32 KB.');
 const d=JSON.parse(text);
 if(d?.format!==profile.format||d.model!==model||!plain(d.title,60)||!Array.isArray(d.items)||!d.items.length||d.items.length>30||Object.keys(d).some(k=>!['format','model','title','items'].includes(k)))throw Error('Pack does not match this 4U Companion edition.');
 const items=d.items.map(i=>{
  if(!i||Object.keys(i).some(k=>!['kind','name'].includes(k))||!profile.kinds.includes(i.kind)||!plain(i.name,48))throw Error('Unsupported pack entry for this edition.');
  return {kind:i.kind,name:i.name.trim()};
 });
 if(new Set(items.map(i=>JSON.stringify([i.kind,i.name.toLowerCase()]))).size!==items.length)throw Error('Duplicate pack item.');
 return {format:profile.format,model,title:d.title.trim(),items};
}
export function emptyTouch(model){requireProfile(model);return {model,touches:0,day:'',daily:0,bingo:0,points:0,active:null};}
export function validateTouch(model,t){
 const p=requireProfile(model);
 if(!t||t.model!==model||Object.keys(t).sort().join()!=='active,bingo,daily,day,model,points,touches'||
 !['touches','daily','bingo','points'].every(k=>Number.isSafeInteger(t[k])&&t[k]>=0)||
 t.touches>999999||t.daily>999999||t.bingo>4||t.points>999999||typeof t.day!=='string'||(t.day&&!/^\d{4}-\d{2}-\d{2}$/.test(t.day))||
 (t.active!==null&&!p.cards.some(([k])=>k===t.active)))throw Error('Invalid local NFC ledger.');
 return t;
}
export function tapLocal(model,state,date=new Date(),roll=Math.random()){
 const s=validateTouch(model,state);
 if(!Number.isFinite(date?.getTime?.())||typeof roll!=='number'||roll<0||roll>=1)throw Error('Invalid local touch input.');
 const pad=n=>String(n).padStart(2,'0');
 const day=date.getFullYear()+'-'+pad(date.getMonth()+1)+'-'+pad(date.getDate());
 const fresh=day>s.day;
 const daily=Math.min(999999,(fresh?0:s.daily)+1), previous=fresh?0:s.bingo;
 const bingo=Math.min(4,Math.floor(daily/3)), lucky=String(date.getDate()).includes('3');
 const slots=roll<(lucky ? .36 : .18), gachapon=roll>.78;
 const points=(bingo>previous?3:0)+(slots?(lucky?4:2):0)+(gachapon?1:0);
 return {state:{...s,touches:Math.min(999999,s.touches+1),day:fresh?day:s.day,daily,bingo,points:Math.min(999999,s.points+points)},bingo:bingo>previous,slots,gachapon,points,lucky};
}

// Original Companion content inspired by card themes; never hardware data.
const cardContents=deep({
 fouru:{
  retro:[['character','Pixel Pal'],['food','Retro Rice'],['room','Dot Room']],
  stage:[['clothing','Stage Ribbon'],['game','Spotlight Steps'],['destination','Music Studio']],
  holiday:[['item','Paper Tree'],['food','Star Cookie'],['room','Snow Window']]
 },
 fouruplus:{
  'spring-plus':[['food','Petal Roll'],['character','Sprout Pal'],['plus-destination','Terrace Garden+']],
  'parade-plus':[['clothing','Procession Cape'],['game','Banner Match'],['plus-destination','Parade Avenue+']]
 }
});
export function previewTouchCard(model,code){
 const cfg=requireProfile(model), c=cfg.cards.find(([id])=>id===code);
 if(!c)throw Error('Touch Card is unavailable for this edition.');
 const items=cardContents[model][code].map(([kind,name])=>({kind,name}));
 return inspectPack(model,JSON.stringify({model,format:cfg.format,title:c[1]+' preview',items}));
}

// This is a local catalog locator, not a password or a hardware download code.
export function localPackCode(model,pack){
 const v=inspectPack(model,JSON.stringify(pack));
 let code=0x811c9dc5;
 for(const char of JSON.stringify(v)){
  code=Math.imul(code^char.codePointAt(0),0x01000193)>>>0;
 }
 return (model==='fouru'?'LOCAL-4U-':'LOCAL-4UP-')+code.toString(16).padStart(8,'0').toUpperCase();
}
export function lookupLocalPack(model,entries,code){
 requireProfile(model);
 if(typeof code!=='string'||code.length>30)throw Error('Enter a local Companion lookup code.');
 const value=code.trim().toUpperCase();
 const prefix=model==='fouru'?'LOCAL-4U-':'LOCAL-4UP-';
 if(!value.startsWith(prefix)||!/^[0-9A-F]{8}$/.test(value.slice(prefix.length)))
  throw Error('This code does not match the selected 4U Companion edition.');
 const matching=new Map();
 for(const entry of entries.filter(x=>x.type==='nfc-pack')){
  if(localPackCode(model,entry.value)!==value)continue;
  const valid=inspectPack(model,JSON.stringify(entry.value));
  matching.set(JSON.stringify(valid),valid);
 }
 if(matching.size!==1)throw Error(matching.size?'This local code matches more than one pack.':'No pack with that local code in this game slot.');
 return matching.values().next().value;
}
