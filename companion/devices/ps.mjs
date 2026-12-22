const deepFreeze=v=>{if(v&&typeof v==='object'&&!Object.isFrozen(v)){Object.values(v).forEach(deepFreeze);Object.freeze(v);}return v;};
const palette=['#F8D1E0','#F7B15C','#AC80CF','#385A70'], mint=['#FCF1CE','#90CFBA','#F58AA1','#384860'];
const row=(id,title,kind,price,shape,colors=palette)=>({id,title,kind,price,palette:[...colors],shape:shape.split(' ')});
export const PS_CATALOG=deepFreeze([
row('rice-bowl','Rice Bowl','meal',20,'........ ..0000.. .000000. .001100. 22222222 .222222. ..2222.. ........'),
row('berry-tart','Berry Tart','snack',15,'........ ...22... ..2222.. .111111. .111111. 00000000 .000000. ........',mint),
row('rain-coat','Rain Coat','clothes',35,'........ ..0000.. .002200. 00022000 ..0220.. ..0110.. ..0000.. ........'),
row('star-clip','Star Clip','accessory',25,'...11... ...11... 11111111 .111111. ..1111.. .11..11. ........ ........',mint),
row('wind-up-bird','Wind-up Bird','item',25,'........ ...000.. ..00301. .22000.. ..0000.. ...1.1.. ........ ........'),
row('cloud-room','Cloud Room','wallpaper',30,'00000000 00110000 01111000 00000000 00000110 00001111 22222222 23232323',mint),
row('heart-note','Heart Note','message-card',10,'22222222 20020022 20101022 20111122 22011222 22202222 22222222 22222222')
]);
export const PS_PIERCES=deepFreeze([['melody-land','Melody Land'],['love-and-melody','Love & Melody'],['royal-change','Royal Change'],['miraculize','Miraculize'],['baby-change','Baby Change']].map(([id,title])=>({id,title})));
export const TOPPINGS=deepFreeze({berry:'#BD3964',cream:'#FFF2C9',sprinkles:'#AE5FEB',herbs:'#397650'});
const color=x=>{if(typeof x!=='string'||!/^#[0-9a-f]{6}$/i.test(x))throw Error('Choose a six-digit color.');return x.toUpperCase();};
export function createDesign(input={}){
 const d=PS_CATALOG.find(x=>x.id===input.id);if(!d||input.kind!==undefined&&input.kind!==d.kind)throw Error('Unknown P’s design or category.');
 const name=input.name??d.title;if(typeof name!=='string'||[...name.trim()].length<1||[...name.trim()].length>32||/[\u0000-\u001F\u007F<>]/u.test(name))throw Error('Use a plain name, 1–32 characters.');
 const pattern=input.pattern??'plain';if(!['plain','dots','stripe'].includes(pattern))throw Error('Unknown pattern.');
 const baseColor=color(input.baseColor??d.palette[0]),patternColor=color(input.patternColor??d.palette[1]),p=[baseColor,patternColor,d.palette[2],d.palette[3]];
 const toppings=input.toppings??[];if(!Array.isArray(toppings)||toppings.length>2||new Set(toppings).size!==toppings.length||toppings.some(x=>!Object.hasOwn(TOPPINGS,x))||toppings.length&&!['meal','snack'].includes(d.kind))throw Error('Use up to two distinct toppings on food.');
 const pixels=d.shape.map((line,y)=>[...line].map((v,x)=>v==='.'?null:p[v==='0'&&(pattern==='stripe'&&y%2===0||pattern==='dots'&&x%2===0&&y%2===0)?1:Number(v)]));
 toppings.forEach((t,i)=>pixels[d.kind==='meal'?3:4][i?5:3]=TOPPINGS[t]);
 return deepFreeze({id:d.id,kind:d.kind,name:name.trim(),price:d.price,pattern,baseColor,patternColor,toppings:[...toppings],pixels});
}
export function requirePierce(id){if(id!==null&&!PS_PIERCES.some(x=>x.id===id))throw Error('Unknown Pierce.');return id;}
export function createGame(mode,random=Math.random){
 const sequence=Array.from({length:mode==='rhythm'?6:4},()=>Math.min(3,Math.floor(random()*4)));
 let i=0,closed=false;
 return Object.freeze({sequence:Object.freeze([...sequence]),tap(n){
  if(closed)return {status:'closed',reward:0};if(n!==sequence[i]){closed=true;return {status:'miss',reward:0};}
  if(++i===sequence.length){closed=true;return {status:'win',reward:mode==='rhythm'?12:8};}return {status:'continue',reward:0};
 }});
}

// Pocket Designer simulation, not the original hardware game.
export function createMemoryLadder(random=Math.random){
 let level=0,index=0,status='study';
 const patterns=[3,4,5].map(n=>Object.freeze(Array.from({length:n},()=>Math.min(3,Math.floor(random()*4)))));
 function view(){
  return {status,level:level+1,index,length:patterns[level].length,
   sequence:status==='study'?[...patterns[level]]:null,reward:status==='won'?16:0};
 }
 function ready(){if(status==='study')status='recall';return view();}
 function tap(n){
  if(status!=='recall'||!Number.isInteger(n)||n<0||n>3)return view();
  if(n!==patterns[level][index])status='lost';
  else if(++index===patterns[level].length){
   if(level===patterns.length-1)status='won';
   else{level++;index=0;status='study';}
  }
  return view();
 }
 return Object.freeze({view,ready,tap});
}
