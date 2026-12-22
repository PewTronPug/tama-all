const freeze=xs=>Object.freeze(xs.map(x=>Object.freeze(x)));
export const market=freeze([
 {id:'deka-rice',title:'Garden Rice',kind:'Meal',price:4},
 {id:'deka-curtain',title:'Sky Curtain',kind:'Room',price:7},
 {id:'deka-ball',title:'Cloud Ball',kind:'Toy',price:5},
 {id:'deka-sweet',title:'Peach Drops',kind:'Snack',price:3}
]);
export const figures=freeze([
 {id:'mame',name:'Mametchi',shop:'Gadget Shop',game:'Gear Sort'},
 {id:'meme',name:'Memetchi',shop:'Ribbon Studio',game:'Color Match'},
 {id:'kuchi',name:'Kuchipatchi',shop:'Picnic Counter',game:'Snack Catch'}
]);
export const townCodes=Object.freeze({'TAMAALL-LOCAL-MARKET':4,'TAMAALL-LOCAL-GARDEN':6,'TAMAALL-LOCAL-ARCADE':8});
export function requireFigure(id){if(id!==null&&!figures.some(x=>x.id===id))throw Error('Unknown local figure.');return id;}
export function prepareFigureSwap(previous,next,confirmed=false){
 requireFigure(previous);requireFigure(next);
 if(previous&&next&&previous!==next&&!confirmed)throw Error('Confirm replacing the local figure.');
 return {next,changed:previous!==next};
}
export function marketItem(id){const x=market.find(x=>x.id===id);if(!x)throw Error('Unknown local market item.');return x;}
export function dekaWheel(points,roll){
 if(!Number.isSafeInteger(points)||points<2||points>999999||typeof roll!=='number'||!Number.isFinite(roll)||roll<0||roll>=1)throw Error('Needs 2 local points and a valid wheel result.');
 return {points:Math.min(999999,points+(roll<.5?-2:2)),won:roll>=.5};
}
export function redeemTown(code,previous){
 if(typeof code!=='string'||!Object.hasOwn(townCodes,code)||!Array.isArray(previous))throw Error('Choose a Companion-only reward code, not a TamaTown login.');
 if(previous.some(x=>x?.id===code))throw Error('This local code was already collected.');
 return Object.freeze({type:'town-reward',id:code});
}
export function arrangePetHouse({theme,room,owned}){
 if(!['garden','moon','sunset'].includes(theme))throw Error('Choose a Pet House theme.');
 if(room!==null&&(marketItem(room).kind!=='Room'||!owned.includes(room)))throw Error('Choose a room from your local market inventory.');
 return {type:'deka-pet-house',id:'pet-house',theme,room};
}
export function validateFinishBackup(id,state){
 if(id==='pluscolor'&&state.slot!==null)throw Error('Home Deka has no local slot.');
 if(id==='tamago')requireFigure(state.slot);
 const seen=new Set();
 for(const r of state.designs){
  if(id==='pluscolor'&&r?.type==='deka-pet-house'){
   if(Object.keys(r).sort().join()!=='id,room,theme,type'||r.id!=='pet-house'||seen.has(r.id))throw Error('Invalid Pet House layout.');
   arrangePetHouse({theme:r.theme,room:r.room,owned:state.designs.filter(item=>item?.type==='deka-purchase').map(item=>item.id)});
   seen.add(r.id);continue;
  }
  if(!r||Object.keys(r).sort().join()!=='id,type'||seen.has(r.id))throw Error('Invalid or duplicate Companion ledger entry.');
  if(id==='tamago'){
   if(r.type!=='town-reward')throw Error('Tama-Go backup contains a foreign record.');
   redeemTown(r.id,[]);
  }else{
   if(r.type!=='deka-purchase')throw Error('Home Deka backup contains a foreign record.');
   marketItem(r.id);
  }
  seen.add(r.id);
 }
}

// Fictional figure-inspired Companion challenges, not figure ROM content.
const arcade=Object.freeze({
 mame:{choices:['8 teeth','12 teeth','16 teeth'],prompts:['Factory gear (8 teeth)','Clock gear (12 teeth)','Lift gear (16 teeth)']},
 meme:{choices:['Pink','Blue','Gold'],prompts:['Rose ribbon (pink)','Rain ribbon (blue)','Sun ribbon (gold)']},
 kuchi:{choices:['Fruit','Bakery','Drinks'],prompts:['Peach','Roll','Lemonade']}
});
export function figureArcade(id,seed){
 requireFigure(id);if(id===null||!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('Choose a local figure to play.');
 const cards=arcade[id], seq=[];
 let r=seed>>>0,turn=0,correct=0;
 for(let i=0;i<5;i++){r=(Math.imul(r,1664525)+1013904223)>>>0;seq.push(Math.floor(r/4294967296*3));}
 const view=()=>({turn,correct,prompt:turn<5?cards.prompts[seq[turn]]:null,
  choices:turn<5?[...cards.choices]:[],status:turn<5?'playing':correct>=4?'won':'lost',reward:turn===5&&correct>=4?5:0});
 function answer(choice){
  if(turn<5&&Number.isInteger(choice)&&choice>=0&&choice<3){if(choice===seq[turn])correct++;turn++;}
  return view();
 }
 return Object.freeze({view,answer});
}
