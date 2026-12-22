export const ADULT_DB='pocketpet-browser-v1';
export const kidDbName=profile=>{
 if(!/^[a-f0-9]{24}$/.test(profile??''))throw Error('Invalid Kids Mode profile.');
 return 'tama-all-kids-v1:'+profile;
};
const tables=['roms','keys','saves','meta'];
export const openPocket=(name=ADULT_DB)=>new Promise((ok,bad)=>{
 const r=indexedDB.open(name,2);
 r.onupgradeneeded=()=>{for(const store of tables)if(!r.result.objectStoreNames.contains(store))r.result.createObjectStore(store,{keyPath:'id'});};
 r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error);
});
const result=r=>new Promise((ok,bad)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error);});
const done=t=>new Promise((ok,bad)=>{t.oncomplete=ok;t.onabort=t.onerror=()=>bad(t.error??Error('Save transaction could not complete.'));});
const models={
 paradise:['Paradise','paradise'], fouru:['4U','fouru'],fouruplus:['4U+','fouruplus'],
 id:['iD','id'],idl:['iD L','idl'],ps:["P’s",'ps'],pluscolor:['Plus Color','pluscolor'],
 on:['Meets / On','on'],p1:['Original P1','p1'],p2:['P2','p2'],tamago:['Tama-Go','tamago'],
 friends:['Friends','friends'],pix:['Pix','pix'],pixparty:['Pix Party','pixparty'],mylab:['My Lab','mylab']
};
export const modelInfo=model=>Object.hasOwn(models,model)?models[model]:null;
function publicCard(id,model,rank){const info=modelInfo(model);return info?{id,model,rank,label:info[0],icon:info[1]}:null;}
const LAB_META='mylab:local-file-info', LAB_BYTES='mylab:local-file-bytes';
const isLabRow=x=>x?.model==='mylab'&&/^[0-9a-f]{64}$/.test(x.hash??'')&&x.id==='mylab:'+x.hash;
export async function rememberAdultLabFile(file,isCurrent=()=>true){
 if(file?.size!==16777216||!isCurrent())return false;
 const rom=await file.arrayBuffer();
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',rom)),b=>b.toString(16).padStart(2,'0')).join('');
 if(!isCurrent())return false;
 const db=await openPocket();
 try{
  if(!isCurrent())return false;
  const t=db.transaction('meta','readwrite'),finish=done(t),store=t.objectStore('meta');
  const info={id:'mylab:'+hash,model:'mylab',hash,name:file.name||'Loaded locally',bytes:rom.byteLength,added:Date.now()};
  let closed=false;
  const watch=request=>{request.onsuccess=()=>{if(!isCurrent()){closed=true;t.abort();}}};
  watch(store.put({id:LAB_META,info}));watch(store.put({id:LAB_BYTES,entry:{...info,rom}}));
  try{await finish;}catch(error){if(closed)return false;throw error;}return true;
 }finally{db.close();}
}
export async function hasAdultLabRom(){
 const db=await openPocket();
 try{return isLabRow((await result(db.transaction('meta').objectStore('meta').get(LAB_META)))?.info);}
 finally{db.close();}
}
export async function listAdultRoms(){
 const db=await openPocket();try{
  const out=[],t=db.transaction(['roms','meta']),r=t.objectStore('roms').openCursor();
  const lab=result(t.objectStore('meta').get(LAB_META));
  await new Promise((ok,bad)=>{r.onerror=()=>bad(r.error);r.onsuccess=()=>{
    const cursor=r.result;if(!cursor){ok();return;}
    const x=cursor.value;if(modelInfo(x.model)&&x.model!=='mylab'&&x.id===x.model+':'+x.hash)out.push({id:x.id,model:x.model,name:x.name});
    cursor.continue();
  };});const info=(await lab)?.info;if(isLabRow(info))out.push({id:info.id,model:info.model,name:info.name});return out;
 }finally{db.close();}
}
export async function setKidShelf(profile,ids){
 // The parent-approved game list must not change while either profile opens.
 const kidName=kidDbName(profile);
 if(!Array.isArray(ids)||!ids.every(id=>typeof id==='string'&&id.length>0&&id.length<=160))
  throw Error('Invalid Kids Mode game selection.');
 const distinct=Object.freeze([...new Set(ids)].slice(0,30));
 const adult=await openPocket();let kid;
 try{
  kid=await openPocket(kidName);
  const t=adult.transaction(['roms','keys','meta']);
  const existing=kid.transaction('roms').objectStore('roms');
  const inputs=await Promise.all(distinct.map(async(id,rank)=>{
    if(id.startsWith('mylab:')){
     const [latest,previous]=await Promise.all([result(t.objectStore('meta').get(LAB_BYTES)),result(existing.get(id))]);
     const rom=latest?.entry?.id===id?latest.entry:previous;
     if(!isLabRow(rom)||rom.id!==id||rom.rom?.byteLength!==16777216)throw Error('My Lab is no longer in the local library.');
     return {rom,linked:null,card:publicCard(id,'mylab',rank)};
    }
    const key=id.split(':').at(-1);
    const [rom,linked]=await Promise.all([result(t.objectStore('roms').get(id)),result(t.objectStore('keys').get(key))]);
    if(!rom||!modelInfo(rom.model)||rom.id!==rom.model+':'+rom.hash)throw Error('A selected game is no longer in the adult library.');
    // Copy local firmware only, never copy the adult profile’s active saves.
    return {rom,linked:linked?.romHash===rom.hash?linked:null,card:publicCard(id,rom.model,rank)};
  }));
  const w=kid.transaction(['roms','keys','meta'],'readwrite'),finish=done(w);
  for(const {rom,linked} of inputs){w.objectStore('roms').put(rom);if(linked)w.objectStore('keys').put(linked);}
  w.objectStore('meta').put({id:'kids:shelf',cards:inputs.map(i=>i.card)});
  await finish;return inputs.map(i=>i.card);
 }finally{adult.close();kid?.close();}
}
export async function readKidShelf(profile,{withPreviews=true}={}){
 const db=await openPocket(kidDbName(profile));
 try{
  const base=await result(db.transaction('meta').objectStore('meta').get('kids:shelf'));if(!Array.isArray(base?.cards))return [];
  if(!withPreviews)return base.cards;
  const tx=db.transaction('meta'),store=tx.objectStore('meta');
  return await Promise.all(base.cards.map(async(card)=>{
    const p=await result(store.get('kids:preview:'+card.id));return {...card,preview:p?.image instanceof Blob?p.image:null};
  }));
 }finally{db.close();}
}
export async function readKidPreview(profile,id){
 const db=await openPocket(kidDbName(profile));
 try{const p=await result(db.transaction('meta').objectStore('meta').get('kids:preview:'+id));
  return p?.image instanceof Blob?p.image:null;
 }finally{db.close();}
}
export async function permittedKidRom(profile,id,model){
 const db=await openPocket(kidDbName(profile));
 try{
  const t=db.transaction(['roms','meta']),[shelf,rom]=await Promise.all([result(t.objectStore('meta').get('kids:shelf')),result(t.objectStore('roms').get(id))]);
  return shelf?.cards?.some(x=>x.id===id&&x.model===model)&&rom?.model===model?rom:null;
 }finally{db.close();}
}
export function makePlayTicket(profile,card){
 const nonce=Array.from(crypto.getRandomValues(new Uint8Array(18)),n=>n.toString(16).padStart(2,'0')).join('');
 sessionStorage.setItem('tama-all:kids-play:v1',JSON.stringify({nonce,profile,id:card.id,model:card.model}));
 return nonce;
}
export async function saveKidPreview(profile,id,canvas,{nativeDurable=false,expectedRevision}={}){
 if(!canvas?.width||!canvas?.height)return;
 const thumb=document.createElement('canvas');thumb.width=144;thumb.height=144;
 const ctx=thumb.getContext('2d');ctx.imageSmoothingEnabled=false;
 const scale=Math.min(144/canvas.width,144/canvas.height);
 const w=canvas.width*scale,h=canvas.height*scale;
 ctx.drawImage(canvas,(144-w)/2,(144-h)/2,w,h);
 const image=await new Promise(ok=>thumb.toBlob(ok,'image/webp',.78));
 if(!image||image.size>170000)return;
 const db=await openPocket(kidDbName(profile));
 try{
  const t=db.transaction(['meta','saves'],'readwrite'),finish=done(t),store=t.objectStore('meta');
  if(nativeDurable&&id.startsWith('mylab:')){store.put({id:'kids:preview:'+id,image,stored:Date.now()});await finish;return;}
  const r=t.objectStore('saves').get(id);
  r.onsuccess=()=>{
   const saved=r.result,revision=saved?.storageRevision??saved?.pixStorageRevision??saved?.updated;
   if(saved&&(expectedRevision===undefined||expectedRevision===revision))store.put({id:'kids:preview:'+id,image,stored:Date.now(),revision});
  };
  await finish;
 }finally{db.close();}
}
