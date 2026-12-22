// Local independent media; no camera prompts, file uploads, or guest DB access.
const MAX=2*1024*1024, DB='tama-social-media-v1';
const types=['image/png','image/jpeg','image/webp'];
const text=(b,start,len)=>String.fromCharCode(...b.subarray(start,start+len));
function valid(w,h){if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>4096||h>4096||w*h>12_000_000)throw Error('Image dimensions exceed the allowed limit.');return {w,h};}
export function imageDimensions(b,mime){
 if(!(b instanceof Uint8Array)||b.byteLength>MAX||b.byteLength<24||!types.includes(mime))throw Error('Choose a PNG, JPEG or WebP image under 2 MiB.');
 const d=new DataView(b.buffer,b.byteOffset,b.byteLength);
 if(mime==='image/png'){
  if(b[0]!==137||text(b,1,3)!=='PNG'||b[4]!==13||b[5]!==10||b[6]!==26||b[7]!==10||d.getUint32(8)!==13||text(b,12,4)!=='IHDR')throw Error('Invalid PNG signature.');
  return valid(d.getUint32(16),d.getUint32(20));
 }
 if(mime==='image/jpeg'){
  if(b[0]!==255||b[1]!==216)throw Error('Invalid JPEG signature.');
  for(let p=2;p+3<b.length;){
   if(b[p++]!==255)throw Error('Invalid JPEG header.');while(p<b.length&&b[p]===255)p++;const marker=b[p++];
   if(marker===217||marker===218)break;
   if(marker===1||marker>=208&&marker<=215)continue;
   if(p+2>b.length)break;const n=d.getUint16(p);if(n<2||p+n>b.length)throw Error('Invalid JPEG segment.');
   if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)){if(n<8)throw Error('Invalid JPEG size.');return valid(d.getUint16(p+5),d.getUint16(p+3));}p+=n;
  }
  throw Error('JPEG dimensions unavailable.');
 }
 if(text(b,0,4)!=='RIFF'||text(b,8,4)!=='WEBP'||d.getUint32(4,true)+8!==b.length)throw Error('Invalid WebP signature.');
 for(let p=12;p+8<=b.length;){
  const kind=text(b,p,4),n=d.getUint32(p+4,true),off=p+8;if(n<0||off+n>b.length)throw Error('Invalid WebP chunk.');
  if(kind==='VP8X'&&n>=10){const w=1+b[off+4]+(b[off+5]<<8)+(b[off+6]<<16),h=1+b[off+7]+(b[off+8]<<8)+(b[off+9]<<16);return valid(w,h);}
  if(kind==='VP8L'&&n>=5&&b[off]===47){const bits=d.getUint32(off+1,true);return valid((bits&16383)+1,((bits>>>14)&16383)+1);}
  if(kind==='VP8 '&&n>=10&&b[off+3]===157&&b[off+4]===1&&b[off+5]===42)return valid(d.getUint16(off+6,true)&16383,d.getUint16(off+8,true)&16383);
  p=off+n+(n&1);
 }
 throw Error('WebP dimensions unavailable.');
}
export async function normalizeMedia(file,kind){
 if(!(file instanceof Blob)||!types.includes(file.type)||file.size<24||file.size>MAX||!['avatar','featured'].includes(kind))throw Error('Choose a PNG, JPEG or WebP image under 2 MiB.');
 const dim=imageDimensions(new Uint8Array(await file.arrayBuffer()),file.type);
 let source,url;
 try{
  if(typeof createImageBitmap==='function')source=await createImageBitmap(file);
  else{url=URL.createObjectURL(file);source=new Image();source.src=url;await source.decode();}
  const sw=source.width??source.naturalWidth,sh=source.height??source.naturalHeight;
  // EXIF orientation may swap axes, but cannot enlarge the decoded pixel budget.
  valid(sw,sh);if(!((sw===dim.w&&sh===dim.h)||(sw===dim.h&&sh===dim.w)))throw Error('Decoded dimensions do not match the image header.');
  const c=document.createElement('canvas');
  if(kind==='avatar'){c.width=c.height=256;const side=Math.min(sw,sh);c.getContext('2d').drawImage(source,(sw-side)/2,(sh-side)/2,side,side,0,0,256,256);}
  else{const scale=Math.min(1,640/sw,480/sh);c.width=Math.max(1,Math.round(sw*scale));c.height=Math.max(1,Math.round(sh*scale));c.getContext('2d').drawImage(source,0,0,c.width,c.height);}
  const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));if(!blob||blob.size>MAX)throw Error('Could not encode a bounded image.');
  return {blob,width:c.width,height:c.height,model:null,slot:null,at:Date.now()};
 }finally{source?.close?.();if(url)URL.revokeObjectURL(url);}
}
function open(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('media');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
const kinds=['avatar','featured','latest'];
export async function readMedia(kind){
 if(!kinds.includes(kind))throw Error('Invalid media slot.');const db=await open();
 try{return await new Promise((resolve,reject)=>{const tx=db.transaction('media'),r=tx.objectStore('media').get(kind);r.onsuccess=()=>{try{resolve(hydrateRow(r.result??{revision:null,media:null}));}catch(e){reject(e);}};r.onerror=()=>reject(r.error);});}finally{db.close();}
}
const galleryLimit=5,galleryBytes=6*1024*1024,showcaseLimit=24,showcaseBytes=12*1024*1024;
// Unique latest model+edition captures are retained independently of recency history.
const captureKey=m=>typeof m?.model==='string'&&typeof m?.edition==='string'?JSON.stringify([m.model,m.edition]):null;
function selectShowcase(entries){const captures=[],seen=new Set();let bytes=0;for(const entry of entries){const key=captureKey(entry.media),size=entry.media?.bytes?.byteLength??entry.media?.blob?.size??Infinity;if(!key||seen.has(key)||bytes+size>showcaseBytes||captures.length>=showcaseLimit)continue;seen.add(key);bytes+=size;captures.push(entry);}return captures;}
// Keep binary pixels as structured-cloned bytes in IndexedDB. WebKit can
// reject storing a Blob/File even after successful canvas encoding. Hydrate
// existing legacy Blob rows and new byte rows identically at the API boundary.
function hydrateMedia(raw){
 if(!raw)return null;if(raw.blob instanceof Blob)return {...raw};
 if(!(raw.bytes instanceof Uint8Array)||raw.mime!=='image/png'||raw.bytes.length<24||raw.bytes.length>MAX)throw Error('Invalid stored image bytes.');
 const {bytes,mime,...meta}=raw;return {...meta,blob:new Blob([bytes],{type:mime})};
}
const hydrateRow=row=>({revision:row.revision,media:hydrateMedia(row.media)});
const hydrateGallery=row=>({revision:row.revision,captures:row.captures.map(x=>({id:x.id,media:hydrateMedia(x.media)}))});
async function encodeMedia(kind,owned,owns){
 validateNormalized(kind,owned);if(!owned)return null;if(!owns())throw Error('Image action no longer current.');
 const {blob,...meta}=structuredClone(owned),bytes=new Uint8Array(await blob.arrayBuffer()),dim=imageDimensions(bytes,'image/png');
 if(!owns()||dim.w!==meta.width||dim.h!==meta.height)throw Error('Image action changed or dimensions differ.');
 return {...meta,bytes,mime:'image/png'};
}
function galleryFrom(row,latest){
 if(row)return row;
 return {revision:latest?.revision??null,captures:latest?.media?[{id:latest.revision,media:latest.media}]:[]};
}
function validateNormalized(kind,owned){
 if(owned!==null&&(!(owned.blob instanceof Blob)||owned.blob.type!=='image/png'||owned.blob.size>MAX||owned.blob.size<24||!Number.isInteger(owned.width)||!Number.isInteger(owned.height)||owned.width<1||owned.height<1||owned.width>(kind==='avatar'?256:640)||owned.height>(kind==='avatar'?256:480)||!Number.isSafeInteger(owned.at)))throw Error('Invalid normalized image.');
}
async function atomicMedia(keys,mutate,owns=()=>true){
 if(typeof owns!=='function'||!owns())throw Error('Image action no longer current.');
 const db=await open();try{if(!owns())throw Error('Image action no longer current.');return await new Promise((resolve,reject)=>{
  const tx=db.transaction('media','readwrite'),s=tx.objectStore('media'),rows={};let count=0,result,err;
  tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(err??tx.error??Error('Media write aborted.'));
  const check=()=>{if(!owns())throw Error('Image action no longer current.');};
  // IDB put() only queues a request. Ownership can change before its success
  // event; check again while the same transaction can still abort atomically.
  const writes=Object.freeze({put(value,key){check();const request=s.put(value,key);
   request.onsuccess=()=>{try{check();}catch(e){err=e;tx.abort();}};return request;}});
  for(const key of keys){const r=s.get(key);r.onsuccess=()=>{rows[key]=r.result;if(++count===keys.length)try{check();result=mutate(rows,writes);check();}catch(e){err=e;tx.abort();}};}
 });}finally{db.close();}
}
export async function readCaptureGallery(){
 const db=await open();try{return await new Promise((resolve,reject)=>{
  const t=db.transaction('media'),s=t.objectStore('media'),g=s.get('gallery'),l=s.get('latest');t.oncomplete=()=>{try{resolve(hydrateGallery(galleryFrom(g.result,l.result)));}catch(e){reject(e);}};t.onabort=()=>reject(t.error??Error('Capture gallery read failed.'));
 });}finally{db.close();}
}
async function readShowcaseRaw(){
 const db=await open();try{return await new Promise((resolve,reject)=>{
  const t=db.transaction('media'),s=t.objectStore('media'),m=s.get('showcase'),g=s.get('gallery'),l=s.get('latest');t.oncomplete=()=>{try{const base=galleryFrom(g.result,l.result);resolve(m.result??{revision:base.revision,captures:selectShowcase(base.captures)});}catch(e){reject(e);}};t.onabort=()=>reject(t.error??Error('Showcase read failed.'));
 });}finally{db.close();}
}
export async function readShowcaseCaptures(){return hydrateGallery(await readShowcaseRaw());}
export async function writeMedia(kind,media,seen,owns=()=>true){
 if(!kinds.includes(kind)||seen!==null&&typeof seen!=='string')throw Error('Invalid media slot.');
 if(!owns())throw Error('Image action no longer current.');
 const owned=await encodeMedia(kind,media===null?null:structuredClone(media),owns);
 let prior=null,priorShowcase=null,older=[],showcase=[];
 if(kind==='latest'){
  prior=await readCaptureGallery();priorShowcase=await readShowcaseRaw();if(!owns())throw Error('Image action no longer current.');
  // Migrate prior legacy Blob entries without discarding them. A revision
  // check in the final transaction prevents stale history from overwriting.
  for(const entry of prior.captures)older.push({id:entry.id,media:await encodeMedia('latest',entry.media,owns)});
  for(const entry of priorShowcase.captures){if(entry.media?.bytes instanceof Uint8Array){if(entry.media.mime!=='image/png'||entry.media.bytes.byteLength<24||entry.media.bytes.byteLength>MAX)throw Error('Invalid stored showcase image.');showcase.push(entry);}else showcase.push({id:entry.id,media:await encodeMedia('latest',entry.media,owns)});}
 }
 const saved=await atomicMedia(kind==='latest'?['latest','gallery','showcase']:[kind],(rows,s)=>{
  if((rows[kind]?.revision??null)!==seen||kind==='latest'&&(galleryFrom(rows.gallery,rows.latest).revision!==prior.revision||(rows.showcase?.revision??galleryFrom(rows.gallery,rows.latest).revision)!==priorShowcase.revision))throw Error('Image changed in another tab. Review and retry.');
  const result={revision:crypto.randomUUID(),media:owned};s.put(result,kind);
  if(kind==='latest'){
   const candidates=owned?[{id:result.revision,media:owned},...older]:[];
   let bytes=0;const captures=[];
   for(const entry of candidates){const length=entry.media?.bytes?.byteLength??Infinity;if(captures.length>=galleryLimit||bytes+length>galleryBytes)break;bytes+=length;captures.push(entry);}
   s.put({revision:result.revision,captures},'gallery');
   s.put({revision:result.revision,captures:owned?selectShowcase([{id:result.revision,media:owned},...showcase]):[]},'showcase');
  }
  return result;
 },owns);return hydrateRow(saved);
}
export async function pinCapture(id,seenGallery,seenFeatured,owns=()=>true){
 if(typeof id!=='string'||typeof seenGallery!=='string'||seenFeatured!==null&&typeof seenFeatured!=='string')throw Error('Invalid capture selection.');
 if(!owns())throw Error('Image action no longer current.');
 const reviewed=await readCaptureGallery(),entry=reviewed.captures.find(x=>x.id===id);
 if(reviewed.revision!==seenGallery||!entry)throw Error('Capture gallery changed. Refresh and review.');
 const encoded=await encodeMedia('featured',entry.media,owns);
 const saved=await atomicMedia(['gallery','latest','featured'],(rows,s)=>{
  const gallery=galleryFrom(rows.gallery,rows.latest);
  if(gallery.revision!==seenGallery||(rows.featured?.revision??null)!==seenFeatured||!gallery.captures.some(x=>x.id===id))throw Error('Capture gallery or featured image changed. Refresh and review.');
  const result={revision:crypto.randomUUID(),media:encoded};s.put(result,'featured');return result;
 },owns);return hydrateRow(saved);
}
export async function clearCaptureGallery(seenGallery,owns=()=>true){
 return atomicMedia(['gallery','latest','showcase'],(rows,s)=>{
  if(galleryFrom(rows.gallery,rows.latest).revision!==seenGallery)throw Error('Capture gallery changed. Refresh and review.');
  const revision=crypto.randomUUID(),result={revision,captures:[]};s.put(result,'gallery');s.put(result,'showcase');s.put({revision,media:null},'latest');return result;
 },owns);
}
export async function shareAvatarThumbnail(){
 const r=await readMedia('avatar');if(!r.media)return null;
 const source=await createImageBitmap(r.media.blob);
 try{const c=document.createElement('canvas');c.width=c.height=96;c.getContext('2d').drawImage(source,0,0,96,96);
  const blob=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.74));if(!blob||blob.size>32768)throw Error('Could not create a bounded shared thumbnail.');
  return 'data:image/jpeg;base64,'+btoa(String.fromCharCode(...new Uint8Array(await blob.arrayBuffer())));
 }finally{source.close();}
}
export async function sanitizeSharedAvatar(url){
 if(typeof url!=='string'||url.length>45000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(url))throw Error('Invalid shared thumbnail.');
 const bytes=Uint8Array.from(atob(url.split(',')[1]),c=>c.charCodeAt(0)),dim=imageDimensions(bytes,'image/jpeg');
 if(bytes.length>32768||dim.w>96||dim.h>96)throw Error('Shared thumbnail exceeds limits.');
 const source=await createImageBitmap(new Blob([bytes],{type:'image/jpeg'}));
 try{if(source.width!==dim.w||source.height!==dim.h)throw Error('Shared thumbnail size mismatch.');const c=document.createElement('canvas');c.width=c.height=96;const side=Math.min(source.width,source.height);c.getContext('2d').drawImage(source,(source.width-side)/2,(source.height-side)/2,side,side,0,0,96,96);
  const blob=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.74));if(!blob||blob.size>32768)throw Error('Could not validate shared thumbnail.');
  return 'data:image/jpeg;base64,'+btoa(String.fromCharCode(...new Uint8Array(await blob.arrayBuffer())));
 }finally{source.close();}
}

// Export only the selected model/edition's small local screenshot, not raw/slot data.
async function smallScreenshot(blob){
 const source=await createImageBitmap(blob);
 try{
  const c=document.createElement('canvas'),scale=Math.min(1,128/Math.max(source.width,source.height));
  c.width=Math.max(1,Math.floor(source.width*scale));c.height=Math.max(1,Math.floor(source.height*scale));
  const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(source,0,0,c.width,c.height);
  for(const q of [.78,.6,.4,.25]){
   const out=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',q));
   if(out&&out.type==='image/jpeg'&&out.size<=6144)return 'data:image/jpeg;base64,'+btoa(String.fromCharCode(...new Uint8Array(await out.arrayBuffer())));
  }
  throw Error('Screenshot cannot fit the small offline card.');
 }finally{source.close();}
}
export async function shareShowcaseThumbnails(top,owns=()=>true){
 const stored=await readShowcaseCaptures(),out=[];
 for(const t of top){
  if(!owns())throw Error('Profile share changed. Review again.');
  const entry=stored.captures.find(x=>x.media.model===t.model&&x.media.edition===t.edition);
  if(entry){const thumbnail=await smallScreenshot(entry.media.blob);if(!owns())throw Error('Profile share changed. Review again.');out.push({model:t.model,edition:t.edition,capturedAt:entry.media.at,thumbnail});}
 }
 const current=await readShowcaseCaptures();if(!owns()||current.revision!==stored.revision)throw Error('Local screenshots changed. Review and create the card again.');
 return out;
}
export async function sanitizeShowcaseThumbnail(url){
 if(typeof url!=='string'||url.length>8300||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(url))throw Error('Invalid shared screenshot.');
 const b=Uint8Array.from(atob(url.split(',')[1]),c=>c.charCodeAt(0)),d=imageDimensions(b,'image/jpeg');
 if(b.length>6144||d.w>128||d.h>128)throw Error('Shared screenshot exceeds limits.');
 // Re-encoding strips metadata. A complete decode is required.
 return smallScreenshot(new Blob([b],{type:'image/jpeg'}));
}
