const protect=xs=>Object.freeze(xs.map(x=>Object.freeze({...x,items:Object.freeze(x.items.map(Object.freeze))})));
export const kinds=Object.freeze(['character','living-space','clock-face','meal','snack','item','accessory','mini-game']);
export const cards=protect([
 {id:'garden',title:'Spring Garden (Companion)',items:[['character','Petal Pal'],['living-space','Greenhouse'],['clock-face','Daisy Dial'],['meal','Garden Sandwich'],['snack','Berry Tart'],['item','Watering Can'],['accessory','Leaf Cap'],['mini-game','Seed Sort']]},
 {id:'night',title:'Starlight (Companion)',items:[['character','Comet Pal'],['living-space','Moon Room'],['clock-face','Star Dial'],['snack','Star Cookie'],['accessory','Orbit Scarf'],['mini-game','Sky Catch']]},
 {id:'ocean',title:'Ocean Day (Companion)',items:[['character','Reef Pal'],['living-space','Coral Room'],['clock-face','Tide Dial'],['item','Shell Lamp'],['meal','Seaweed Roll'],['mini-game','Shell Match']]},
 {id:'bakery',title:'Sweet Bakery (Companion)',items:[['character','Biscuit Pal'],['living-space','Bakery Room'],['clock-face','Cookie Dial'],['meal','Toast Plate'],['snack','Jam Biscuit'],['item','Mixing Bowl'],['accessory','Apron'],['mini-game','Cookie Tray']]}
]);
export const drops=protect([{id:'confetti',title:'Confetti Day',items:[['accessory','Confetti Crown']]},{id:'harbor',title:'Harbor Weekend',items:[['item','Harbor Lantern']]},{id:'bakery-day',title:'Bakery Day',items:[['snack','Rose Cookie']]}]);
export function idFor(value){if(value===null)return null;if(!cards.some(c=>c.id===value))throw Error('Unknown local Smart card.');return value;}
export function prepareCardChange(previous,next,allowReplace=false){
 idFor(previous);idFor(next);
 if(previous&&next&&previous!==next&&!allowReplace)throw Error('Confirm replacement of the local card first.');
 return {previous,next,changed:previous!==next};
}
export function requireDrop(id){const item=drops.find(d=>d.id===id);if(!item)throw Error('Unknown Smart Station preview.');return item;}
export function validateSmartBackup(data){
 idFor(data.slot);const seen=new Set();
 for(const r of data.designs){
  if(r?.type!=='smart-event-preview'||Object.keys(r).sort().join()!=='id,type'||seen.has(r.id))throw Error('Invalid Smart Station preview.');
  requireDrop(r.id);seen.add(r.id);
 }
}

// Original preview artwork and manually selected time, not Smart RTC.
const themes=Object.freeze({
 garden:['#dff4d8','#32694f','#b95579'],night:['#201d47','#f6e59e','#f598bb'],
 ocean:['#d4f2fa','#1d5482','#c04e44'],bakery:['#ffe3b7','#7f3f2f','#a52350']
});
export function cardPreview(id,category='all',hour=10,minute=8){
 const card=cards.find(c=>c.id===idFor(id));
 if(category!=='all'&&!kinds.includes(category))throw Error('Unknown Smart catalog category.');
 if(!Number.isInteger(hour)||hour<0||hour>23||!Number.isInteger(minute)||minute<0||minute>59)throw Error('Preview time must be a valid 24-hour time.');
 if(!card)return null;
 const item=card.items.find(x=>x[0]==='clock-face');
 const hand=(fraction,length)=>[16+Math.round(Math.sin(fraction*Math.PI*2)*length),16-Math.round(Math.cos(fraction*Math.PI*2)*length)];
 return {items:card.items.filter(([kind])=>category==='all'||category===kind),
  dial:item?{name:item[1],colors:[...themes[id]],hour:hand((hour%12+minute/60)/12,6),minute:hand(minute/60,10),label:String(hour).padStart(2,'0')+':'+String(minute).padStart(2,'0')}:null};
}
