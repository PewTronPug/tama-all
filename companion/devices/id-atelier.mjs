const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
const rooms=[
 ['item','Item Workshop','Mametchi','Toolbox','..00..00'],
 ['wallpaper','Room Workshop','Kuromametchi','Cloud Room','00000000'],
 ['meal','Meal Kitchen','Kuchipatchi','Lunch Plate','..0110..'],
 ['snack','Sweet Shop','Chamametchi','Berry Pudding','...11...'],
 ['accessory','Accessory Studio','Lovelitchi','Ribbon Clip','001..100'],
 ['photo-dress','Photo Dress','Memetchi','Photo Dress','...00...',['id']],
 ['photo-background','Photo Background','Flowertchi','Photo Garden','..11..00',['id']],
 ['movie','Play & Movie Stage','Kikitchi / Gozarutchi / Makiko','Paper Theatre','00011000',['id']],
 ['gift','Gift Desk','Melodytchi / Hapihapitchi','Gift Box','11111111'],
 ['letter','Letter Desk','Uwasatchi','Gossip Letter','00011000']
];
export const ATELIER_ROOMS=freeze(rooms.map(([id,title,host,base,line,models=['id','idl']])=>({id,title,host,base,models,palette:['#ECC7DA','#8D6998'],pattern:['........',line,'..0000..','.010010.','.001100.','..0000..',line,'........']})));
function profile(id){if(!['id','idl'].includes(id))throw RangeError('Unsupported Atelier model');return id;}
export function atelierFor(id){return freeze(ATELIER_ROOMS.filter(r=>r.models.includes(profile(id))));}
export const ATELIER_GAMES=freeze([
 ['bubble','Bubble Blast','Pop the floating bubble.',['Rock','Bubble','Leaf'],1],
 ['timer','Timer','Pick the clock showing the target 5 seconds.',['2 s','8 s','5 s'],2],
 ['hat','Hat Factory','Choose the unfinished hat.',['Bare hat','Trimmed hat','Finished hat'],0],
 ['disco','Disco Dance','Match up, up, down.',['Up, down, up','Up, up, down','Down, up, up'],1],
 ['drawing','Drawing','Find the king’s crown.',['Leaf','Moon','Crown'],2]
]);
function color(v){if(typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v))throw Error('Choose #RRGGBB colors.');return v.toUpperCase();}
export function createAtelierDesign(id,input){
  const r=atelierFor(id).find(x=>x.id===input?.kind);
  if(!r)throw RangeError('This Atelier room is unavailable for this model.');
  const name=input.name?.trim()||r.base;
  if(typeof name!=='string'||[...name].length>36||/[<>]/.test(name))throw Error('Choose a plain name of up to 36 characters.');
  const palette=[color(input.baseColor??r.palette[0]),color(input.accentColor??r.palette[1])];
  return freeze({model:id,kind:r.id,host:r.host,name,palette,width:8,height:8,pixels:r.pattern.map(row=>[...row].map(c=>c==='.'?null:palette[Number(c)])),mode:'simulation'});
}
export const ID_ATELIER=freeze({model:'id',rooms:atelierFor('id'),games:ATELIER_GAMES});
export const IDL_ATELIER=freeze({model:'idl',rooms:atelierFor('idl'),games:ATELIER_GAMES});

// Companion metadata only, never a translator for native IR download bytes.
const sets=freeze({
 id:[['Photo Garden Studio',[['photo-dress','Sweet Ribbon'],['photo-background','Moon Garden'],['movie','Paper Stage']]],['iD Picnic',[['meal','Picnic Rice'],['snack','Jam Tart']]]],
 idl:[['Color Garden Studio',[['wallpaper','Moon Room'],['accessory','Garden Ribbon'],['item','Party Lantern']]],['iD L Picnic',[['meal','Flower Rice'],['snack','Berry Roll']]]]
});
export function stationPacksFor(id){
 return sets[profile(id)].map(([title,items])=>({format:'tama-all-atelier-pack-v1',model:id,title,items:items.map(([kind,name])=>({kind,name}))}));
}
export function readStationPack(id,input){
 profile(id);
 if(typeof input!=='string'||new TextEncoder().encode(input).length>8192)throw Error('Choose a Companion JSON pack under 8 KiB.');
 let obj;
 try{obj=JSON.parse(input);}catch{throw Error('Not Companion JSON. Native IR files stay locked.');}
 if(!obj||Object.keys(obj).sort().join()!=='format,items,model,title'||obj.format!=='tama-all-atelier-pack-v1'||obj.model!==id)throw Error('Pack does not match this Atelier edition.');
 function name(s){
  if(typeof s!=='string'||!s.trim()||[...s.trim()].length>36||/[<>\x00-\x1f\x7f]/u.test(s))throw Error('Use a plain name of 1 to 36 characters.');
  return s.trim();
 }
 if(!Array.isArray(obj.items)||!obj.items.length||obj.items.length>24)throw Error('Choose a pack with 1 to 24 entries.');
 const items=obj.items.map(x=>{
  if(!x||Object.keys(x).sort().join()!=='kind,name')throw Error('Unexpected Station record fields.');
  return {kind:createAtelierDesign(id,{kind:x.kind}).kind,name:name(x.name)};
 });
 const keys=items.map(x=>x.kind+':'+x.name.normalize('NFC').toLowerCase());
 if(new Set(keys).size!==keys.length)throw Error('A Station pack cannot repeat an entry.');
 return {type:'atelier-pack',model:id,title:name(obj.title),items};
}
export function validateStationPreview(id,x){
 if(Object.keys(x).sort().join()!=='items,model,title,type'||x.type!=='atelier-pack')throw Error('Invalid local Station preview.');
 return readStationPack(id,JSON.stringify({format:'tama-all-atelier-pack-v1',model:x.model,title:x.title,items:x.items}));
}

// Read a local preview only; an obsolete picker result cannot replace the new selection.
export async function inspectStationPack(id,file,isCurrent){
 if(!isCurrent())return null;
 if(!file||file.size>8192)throw Error('Choose a Companion JSON pack under 8 KiB.');
 let content;
 try{content=await file.text();}
 catch(error){if(!isCurrent())return null;throw error;}
 return isCurrent()?readStationPack(id,content):null;
}
