const data=Object.freeze({
 p1:Object.freeze({game:'Guess which way the pet will turn.',chart:'https://tamagotchi-official.com/us/series/original/item/01_265/'}),
 p2:Object.freeze({game:'Guess whether the next number is higher or lower.',chart:'https://tamagotchi-official.com/us/series/original/item/01_257/'})
});
export const stages=Object.freeze(['Egg','Baby','Child','Teen','Adult']);
export function classicCare(model,{stage='Egg',age=null,weight=null,misses=0}={}){
 const whole=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
 if(!Object.hasOwn(data,model)||!stages.includes(stage)||(age!==null&&!whole(age,999))||(weight!==null&&!whole(weight,9999))||!whole(misses,999))throw Error('Enter whole nonnegative numbers for this model.');
 return Object.freeze({...data[model],model,stage,age,weight,misses,mode:'manual-reference',guestWrites:false});
}

const manual='https://tamagotchi-official.com/manual/toy/original/Original_webmanual.pdf';
const troubleshooting=Object.freeze([
 Object.freeze({label:'Check the attention light', detail:'Open the health meter when the pet calls. Read its hunger, happiness, and discipline first; check food, care, and cleanup before doling out discipline.'}),
 Object.freeze({label:'Respond to a skull', detail:'Select the medicine icon and confirm with B. Check the screen again; the pet may need another dose.'}),
 Object.freeze({label:'Record what you observe', detail:'Write down the life stage and any age or weight the game shows. A note is not a recorded guest action or a growth prediction.'})
]);
const quick=Object.freeze({
 p1:Object.freeze({label:'Gen 1 care guide',manual,play:'This edition’s game is about predicting the direction of the next turn.',steps:troubleshooting}),
 p2:Object.freeze({label:'Gen 2 care guide',manual:manual+'#page=10',play:'This edition’s number game uses A for lower and B for higher.',steps:troubleshooting})
});
export const classicQuickGuide=model=>{
 if(!Object.hasOwn(quick,model))throw Error('Unknown classic archive.');
 return quick[model];
};

// Official Bandai character lists identify the two lineups; link to the actual
// growth charts instead of copying their protected images or inventing routes.
// Published guidance does not establish numerical per-revision care-miss limits.
const growth=Object.freeze({
 p1:Object.freeze({generation:'Gen 1',characters:Object.freeze([
  Object.freeze({stage:'Baby',names:Object.freeze(['Babytchi'])}),Object.freeze({stage:'Child',names:Object.freeze(['Marutchi'])}),
  Object.freeze({stage:'Teen',names:Object.freeze(['Tamatchi','Kuchitamatchi'])}),Object.freeze({stage:'Adult',names:Object.freeze(['Mametchi','Ginjirotchi','Maskutchi','Kuchipatchi','Nyorotchi','Tarakotchi'])})]),
  characterSources:Object.freeze(['https://tamagotchi-official.com/us/series/original/character/','https://tamagotchi-official.com/us/series/original/character/?p=2']),
  chart:'https://tamagotchi-official.com/us/series/original/item/01_265/',careMissThresholds:null,careThresholdStatus:'Not established for Gen 1 firmware. Record observed misses only.'}),
 p2:Object.freeze({generation:'Gen 2',characters:Object.freeze([
  Object.freeze({stage:'Baby',names:Object.freeze(['Shirobabytchi'])}),Object.freeze({stage:'Child',names:Object.freeze(['Tonmarutchi'])}),
  Object.freeze({stage:'Teen',names:Object.freeze(['Tongaritchi','Hashitamatchi'])}),Object.freeze({stage:'Adult',names:Object.freeze(['Mimitchi','Pochitchi','Zukitchi','Hashizotchi','Takotchi','Kusatchi'])})]),
  characterSources:Object.freeze(['https://tamagotchi-official.com/us/series/original/character/?p=2','https://tamagotchi-official.com/us/series/original/character/?p=3']),
  chart:'https://tamagotchi-official.com/us/series/original/item/01_257/',careMissThresholds:null,careThresholdStatus:'Not established for Gen 2 firmware. Gen 1 thresholds cannot be reused.'})
});
export function classicGrowthReference(model){if(!Object.hasOwn(growth,model))throw Error('Unknown classic archive.');return growth[model];}
