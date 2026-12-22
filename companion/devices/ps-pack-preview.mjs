export const NAMESPACE='tama-all-ps-pack-v1';
const kinds=['meal','snack','clothes','accessory','item','wallpaper','message-card'];
const words=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9 .,'’!?()&-]{0,47}$/u.test(x)&&x.trim()===x;
const shape=(x,fields)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join()===fields;
export function inspectPsPack(text){
 if(typeof text!=='string'||text.length>8192||new TextEncoder().encode(text).length>8192)throw Error('Choose a P’s local pack JSON under 8 KiB.');
 let p;try{p=JSON.parse(text);}catch{throw Error('Invalid preview JSON.');}
 const compact=text.replace(/"(?:[^"\\]|\\.)*"|[ \t\n\r]+/g,token=>token[0]==='"'?token:'');
 if(compact!==JSON.stringify(p))throw Error('Ambiguous preview JSON.');
 if(!shape(p,'entries,namespace,target,title')||p.namespace!==NAMESPACE||p.target!=='ps'||!words(p.title)||!Array.isArray(p.entries)||!p.entries.length||p.entries.length>24)throw Error('Pack is not a P’s local manifest.');
 const seen=new Set();
 for(const x of p.entries){
  if(!shape(x,'id,kind,title')||typeof x.id!=='string'||!/^[a-z][a-z0-9-]{0,47}$/.test(x.id)||!kinds.includes(x.kind)||!words(x.title)||seen.has(x.id))throw Error('Invalid or duplicate P’s preview entry.');
  seen.add(x.id);Object.freeze(x);
 }
 Object.freeze(p.entries);
 return Object.freeze(p);
}
const make=(title,entries)=>inspectPsPack(JSON.stringify({namespace:NAMESPACE,target:'ps',title,entries:entries.map(([id,kind,title])=>({id,kind,title}))}));
export const samplePsPacks=Object.freeze([
 make('Pearl Atelier',[['ribbon','accessory','Pearl Ribbon'],['studio','wallpaper','Pearl Studio']]),
 make('Picnic Atelier',[['berry','snack','Berry Slice'],['post','message-card','Orchard Post']])
]);
export function validatePsPreview(r){
 if(!shape(r,'pack,type')||r.type!=='ps-pack-preview')throw Error('Invalid Pocket Designer preview record.');
 return inspectPsPack(JSON.stringify(r.pack));
}
