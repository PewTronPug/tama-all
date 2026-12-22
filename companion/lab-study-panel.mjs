import {labColors} from './devices/paradise.mjs';
import {planets,patterns,eggStudy} from './devices/lab-study.mjs';
export function drawLabStudy({content,state,el,button,select,field,say,act,update,log,draw,current}){
 const options=x=>x.map(v=>[v,v]);
 const planet=select('Planet',options(planets)), first=select('First color',options(Object.keys(labColors))), second=select('Second color',options(Object.keys(labColors))), pattern=select('Egg pattern',options(patterns));
 const name=el('input',null,{maxlength:'44','aria-label':'Observation name'});
 const canvas=el('canvas',null,{width:'8',height:'8','aria-label':'Fictional egg preview'}), status=el('p');second.value='rose';
 function preview(){
  const p=eggStudy({planet:planet.value,first:first.value,second:second.value,pattern:pattern.value,name:name.value.trim()||'Egg study'});
  status.textContent=p.record.planet+' · '+p.record.pattern+' · '+p.record.first+' / '+p.record.second;
  const ctx=canvas.getContext('2d');if(ctx){ctx.clearRect(0,0,8,8);p.pixels.forEach((row,y)=>row.forEach((color,x)=>{if(color){ctx.fillStyle=color;ctx.fillRect(x,y,1,1);}}));}return p.record;
 }
 for(const input of [planet,first,second,pattern])input.addEventListener('change',()=>{try{preview();}catch(e){status.textContent=e.message;}});
 preview();
 content.append(el('h3','Egg Study'),el('p','Fictional color and pattern sandbox. It does not read genes, predict stock offspring, or send anything to Paradise.'),
  field('Planet',planet),field('First color',first),field('Second color',second),field('Pattern',pattern),field('Name',name),canvas,status,
  button('Save egg observation',()=>act(async()=>{
   const record=preview(), receipt=await log('design',{mode:'egg-study',planet:record.planet});
   if(!current())return;
   await update(v=>{if(v.designs.length>=100)throw Error('The local shelf is full.');return {...v,designs:[record,...v.designs],log:[receipt,...v.log].slice(0,100)};});
   say('Egg observation saved locally.');draw();
  })),el('h4','Saved egg observations'));
 for(const item of state.designs)if(item?.type==='lab-study')content.append(el('p',item.name+' · '+item.planet+' · '+item.pattern));
}
