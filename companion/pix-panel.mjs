import qrcode from './vendor/qrcode-generator.mjs';
import {itemsFor,encodePreview,decodePreview} from './devices/pix-code-studio.mjs';
export function makeMatrix(code,target){
 decodePreview(code,target);
 const qr=qrcode(0,'M');qr.addData(code,'Byte');qr.make();
 const n=qr.getModuleCount();
 return Array.from({length:n},(_,y)=>Array.from({length:n},(_,x)=>qr.isDark(y,x)));
}
function qrPreview(el,downloadLabel){
 const canvas=el('canvas',null,{'aria-label':'Tama All Companion QR',style:'max-width:100%;height:auto;aspect-ratio:1;width:180px'});
 const dl=el('a',downloadLabel,{download:'tama-all-companion-qr.png'});
 function reset(){canvas.hidden=true;dl.hidden=true;dl.removeAttribute('href');}
 reset();
 function draw(code,target){
  reset();
  const matrix=makeMatrix(code,target),n=matrix.length,cell=5;
  canvas.width=canvas.height=(n+8)*cell;
  const ctx=canvas.getContext('2d');if(!ctx)return false;
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='#000';
  matrix.forEach((row,y)=>row.forEach((dark,x)=>{if(dark)ctx.fillRect((x+4)*cell,(y+4)*cell,cell,cell);}));
  const url=canvas.toDataURL('image/png');
  if(url.startsWith('data:image/png')){dl.href=url;dl.hidden=false;}
  canvas.hidden=false;return !dl.hidden;
 }
 return {canvas,dl,draw,reset};
}
export function savedPixPreviews(designs,model){
 const out=[];
 for(const r of designs)try{
  if(r?.type!=='pix-local-code')continue;
  out.push({code:r.code,...decodePreview(r.code,model)});
 }catch{}
 return out;
}
const pixName=id=>id==='pixparty'?'Pix Party':'Pix';

export function drawPix({showReference=()=>{},id,content,view,state,el,field,button,select,act,update,log,say,current}){
 if(view==='Local Code Library'){
  const rows=savedPixPreviews(state.designs,id);
  content.append(el('h3','Saved Companion previews'),el('p','Local preview codes only. They do not work on physical Pix devices.'));
  if(!rows.length){content.append(el('p','No preview codes saved on this model yet.'));return;}
  const categories=[...new Set(rows.map(r=>r.kind))];
  const filter=select('Code category',[['all','All categories'],...categories.map(kind=>[kind,kind])]);
  const choose=select('Saved preview',[]);
  const output=el('textarea',null,{readonly:'','aria-label':'Selected saved payload',rows:'3'});
  const detail=el('p',null,{'aria-live':'polite'});
  const preview=qrPreview(el,'Download saved QR PNG');
  const list=el('ul',null,{'aria-label':'Matching local payloads'});
  function selection(){
   const row=rows[Number(choose.value)];
   preview.reset();
   output.value=row.code;detail.textContent=pixName(row.source)+' → '+pixName(row.target)+' · '+row.kind+' · local only';
  }
  function updateFilter(){
   const entries=rows.map((row,i)=>[row,i]).filter(([r])=>filter.value==='all'||r.kind===filter.value);
   choose.replaceChildren(...entries.map(([row,i])=>el('option',row.title,{value:String(i)})));
   choose.value=String(entries[0][1]);
   list.replaceChildren(...entries.map(([row])=>{const li=el('li');li.append(el('code',row.code));return li;}));
   selection();
  }
  filter.addEventListener('change',updateFilter);
  choose.addEventListener('change',selection);
  content.append(field('Category',filter),field('Select a saved preview',choose),detail,
   field('Saved preview text',output),button('Select saved code text',()=>{output.focus();output.setSelectionRange(0,output.value.length);}),
   button('Show saved QR',()=>{
    const row=rows[Number(choose.value)];
    try{if(!preview.draw(row.code,id))say('QR image unavailable. The preview text is still selectable.');}
    catch{preview.reset();say('QR image unavailable. The preview text is still selectable.');}
   }),preview.canvas,preview.dl,list);
  updateFilter();
  return;
 }
 const items=itemsFor(id),item=select('Preview item',items.map(x=>[x.id,x.title+' · '+x.kind]));
 const art=()=>showReference('item',item.value);item.addEventListener('change',art);art();
 const target=select('Preview receiver',id==='pix'?[['pix','Pix']]:[['pixparty','Pix Party'],['pix','Pix (playdate only)']]);
 const output=el('textarea',null,{readonly:'','aria-label':'Local QR payload',rows:'3'});
 const input=el('textarea',null,{maxlength:'192','aria-label':'Paste Companion code',rows:'3'});
 const image=qrPreview(el,'Download local QR PNG');
 function show(){
  image.reset();output.value='';
  try{
   const code=encodePreview(id,target.value,item.value);output.value=code;
   if(!image.draw(code,target.value))say('QR image unavailable. You can still copy the text.');
  }catch(e){say(e.message);}
 }
 const preview=()=>act(async()=>{
  const p=decodePreview(input.value,id);
  const r=await log('packet',{preview:p.id,source:p.source,target:p.target});
  if(!current())return;const code=input.value;
  if(code!==encodePreview(p.source,p.target,p.id))throw Error('Code changed. Open the preview again.');
  await update(v=>{if(v.designs.some(x=>x.code===code))return v;if(v.designs.length>=100)throw Error('Local code library is full.');return {...v,designs:[{type:'pix-local-code',code},...v.designs],log:[r,...v.log].slice(0,100)};});
  say(p.title+' saved in Companion only. No camera or game access.');
 });
 content.append(el('h3','Local QR Studio'),el('p','These QR codes contain Tama All preview text. They are not hardware Tama Codes. Scan directly in emulator is locked pending a stock acceptance fixture.'),
  field('Item or invite',item),field('Receiver',target),button('Generate local QR',show),image.canvas,image.dl,field('QR text payload',output),
  field('Paste a Companion preview code',input),button('Open and save local preview',preview));
}
