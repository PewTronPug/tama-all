export const PREFIX='TAMAALL-PIX-PREVIEW:';
const entry=(id,title,kind,party=false)=>Object.freeze({id,title,kind,party});
export const catalog=Object.freeze([
 entry('garden-rice','Garden Rice','meal'),entry('berry-parfait','Berry Parfait','snack'),
 entry('foam-kite','Foam Kite','item'),entry('petal-crown','Petal Crown','accessory'),
 entry('cloud-chair','Cloud Chair','furniture'),entry('paper-stars','Paper Stars','decoration'),
 entry('party-bunting','Party Bunting','party',true),entry('garden-invite','Garden Playdate','playdate')
]);
const device=id=>{if(!['pix','pixparty'].includes(id))throw Error('Unsupported Pix Companion model.');return id;};
export function itemsFor(id){device(id);return catalog.filter(x=>id==='pixparty'||!x.party);}
export function makePreview(source,target,id){
 const item=itemsFor(source).find(x=>x.id===id);device(target);
 if(!item||(item.party&&target!=='pixparty'))throw Error('This local preview is not available on both models.');
 if(source!==target&&!(item.kind==='playdate'&&source==='pixparty'&&target==='pix'))throw Error('Unsupported local preview direction.');
 return Object.freeze({source,target,id,kind:item.kind,title:item.title,mode:'simulation',hardwareCompatible:false});
}
export function encodePreview(source,target,id){makePreview(source,target,id);return PREFIX+JSON.stringify({v:1,from:source,to:target,id});}
export function decodePreview(code,target){
 device(target);if(typeof code!=='string'||code.length>192||!code.startsWith(PREFIX))throw Error('Choose a Tama All Companion preview, not a hardware Tama Code.');
 let x;try{x=JSON.parse(code.slice(PREFIX.length));}catch{throw Error('Invalid local preview.');}
 if(x?.v!==1||x.to!==target)throw Error('Preview receiver does not match this model.');
 if(code!==encodePreview(x.from,x.to,x.id))throw Error('Invalid preview encoding.');
 return makePreview(x.from,x.to,x.id);
}
export function validatePixBackup(id,entries){
 for(const r of entries){
  if(r?.type!=='pix-local-code'||Object.keys(r).sort().join()!=='code,type')throw Error('Invalid Pix Companion record.');
  decodePreview(r.code,id);
 }
}
