import {inspectPsPack,samplePsPacks} from './devices/ps-pack-preview.mjs';
export function drawPsPacks({content,state,el,button,field,say,act,update,log,draw,current}){
 const file=el('input',null,{type:'file',accept:'.json,application/json','aria-label':'P’s preview pack JSON'}),output=el('section');
 function show(pack){
  output.replaceChildren(el('h4',pack.title),...pack.entries.map(x=>el('p',x.title+' · '+x.kind)),button('Save local P’s pack preview',()=>act(async()=>{
   const r=await log('packet',{mode:'ps-pack-preview',action:'ir',title:pack.title});
   if(!current())return;
   await update(v=>{
    if(v.designs.some(x=>x.type==='ps-pack-preview'&&JSON.stringify(x.pack)===JSON.stringify(pack)))return v;
    if(v.designs.length>=100)throw Error('The local shelf is full.');
    return {...v,designs:[{type:'ps-pack-preview',pack},...v.designs],log:[r,...v.log].slice(0,100)};
   });say('P’s pack preview saved locally. Nothing installed.');draw();
  })));
 }
 content.append(el('h3','P’s Station pack previews'),el('p','Companion JSON previews are separate from the original-download inspector. Guest IR installation remains locked.'),
  ...samplePsPacks.map(p=>button(p.title,()=>show(p))),field('Preview pack',file),button('Inspect P’s JSON',()=>act(async()=>{
   output.replaceChildren();const f=file.files?.[0];if(!f||f.size>8192)throw Error('Choose a local JSON manifest under 8 KiB.');
   const p=inspectPsPack(await f.text());if(current())show(p);
  })),output);
 for(const v of state.designs)if(v?.type==='ps-pack-preview')content.append(el('p','Saved preview: '+v.pack.title));
}
