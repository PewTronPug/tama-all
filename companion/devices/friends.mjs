export const friendsCatalog=Object.freeze([
 {id:'paper-star',title:'Paper Star Ring',kind:'jewelry'},
 {id:'rainbow-band',title:'Rainbow Band',kind:'jewelry'},
 {id:'flower-beads',title:'Flower Beads',kind:'jewelry'},
 {id:'garden-day',title:'Garden Day',kind:'playdate'}
].map(Object.freeze));
export function previewFriends({from,to,kind,value}={}){
 if(from!=='friends'||to!=='friends')throw Error('Friends-only preview; 4U and 4U+ are separate.');
 let title;
 if(kind==='text'){
  if(typeof value!=='string'||!value.trim()||value.trim().length>24||!/^[-.A-Za-z0-9 ,!?' ]+$/.test(value))throw Error('Use 1–24 plain characters.');
  title=value.trim();
 }else{
  const r=friendsCatalog.find(x=>x.id===value&&x.kind===kind);if(!r)throw Error('Unknown Dream Town preview.');
  title=r.title;
 }
 return Object.freeze({from,to,kind,title,mode:'simulation',status:'preview-only'});
}

// Local drafts are neither radio frames nor a second virtual game's inventory.
export function friendsBumpDraft(input){
 const preview=previewFriends(input);
 return Object.freeze({type:'friends-bump-draft',kind:preview.kind,value:preview.kind==='text'?preview.title:input.value});
}
export function friendsDraftTitle(draft){
 return previewFriends({from:'friends',to:'friends',kind:draft.kind,value:draft.value}).title;
}

// Local styling templates only; these are not Friends inventory structures.
export const jewelryColors=Object.freeze({rose:'#D96C91',gold:'#E5AE42',mint:'#419F85',sky:'#5A91C9',plum:'#795585'});
export function styleJewelry({base,band,gem}={}){
 if(!friendsCatalog.some(x=>x.id===base&&x.kind==='jewelry'))throw Error('Choose a Dream Town jewelry template.');
 if(!Object.hasOwn(jewelryColors,band)||!Object.hasOwn(jewelryColors,gem))throw Error('Choose two local jewelry colors.');
 return {type:'friends-jewelry',base,band,gem};
}
export function validateFriendsBackup(data){
 if(data.slot!==null)throw Error('Friends has no Companion cartridge slot.');
 const found=new Set();
 for(const x of data.designs){
  const keys=x&&Object.keys(x).sort().join();
  const isDraft=x?.type==='friends-bump-draft';
  if(isDraft?keys!=='kind,type,value':keys!=='band,base,gem,type'||x?.type!=='friends-jewelry')
   throw Error('Invalid Friends Companion record.');
  const rec=JSON.stringify(isDraft?friendsBumpDraft({from:'friends',to:'friends',kind:x.kind,value:x.value}):styleJewelry(x));
  if(found.has(rec))throw Error('Duplicate Friends Companion record.');
  found.add(rec);
 }
 if(data.designs.filter(x=>x.type==='friends-bump-draft').length>20)throw Error('Dream Town draft drawer is full.');
}
