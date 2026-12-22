import {openParadiseStockOperator} from './paradise-stock-operator.mjs';
const $=id=>document.getElementById(id),roles=['sender','receiver'];
const allowed=()=>{try{return !window.TamaKidsRoute?.redirect&&!window.TamaKidsRoute?.locked&&!window.TamaKidsRoute?.play&&Boolean(window.TamaKidsRoute)&&(!localStorage.getItem('tama-all:kids-lock:v1')||JSON.parse(localStorage.getItem('tama-all:kids-lock:v1'))?.active===false);}catch{return false;}};
if(!allowed())throw Error('Developer diagnostic is adult-only.');
let session=null,controller=null,generation=0,busy=false,playing=false,frameId=0,last=0,carry=0;
const status=text=>$('status').textContent=text;
function stopPlay(){playing=false;cancelAnimationFrame(frameId);frameId=0;carry=0;}
function eraseInputs(){for(const r of roles){$(r+'Rom').value='';$(r+'Key').value='';$(r+'Baseline').value='';$(r+'Post').value='';}$('candidateJs').value='';$('candidateWasm').value='';$('authorized').checked=false;$('coldResume').checked=false;$('priorReceipt').value='';}
function reset(message='Disposable diagnostic discarded.'){
 generation++;stopPlay();controller?.abort();controller=null;session?.dispose();session=null;busy=false;eraseInputs();
 $('setup').disabled=false;$('workspace').hidden=true;$('cancel').disabled=true;$('receipt').value='';status(message);
 for(const r of roles){const c=$(r+'Lcd');c.getContext('2d').clearRect(0,0,c.width,c.height);}
}
function configure(){
 const action=$('action').value;
 for(const r of roles){
  const select=$(r+'Edition'),old=select.value;select.replaceChildren();
  if(r==='sender'&&action!=='playdate'){select.add(new Option('My Lab','my-lab'));$(r+'Revision').value='v1.0.00';$(r+'Revision').readOnly=true;}
  else{
   $(r+'Revision').readOnly=false;if($(r+'Revision').value==='v1.0.00')$(r+'Revision').value='';
   const choices=['land','water','sky','jade-forest','tropics','glacier','neon-planets'];
   for(const ed of choices)if(!['food','invite'].includes(action)||ed==='neon-planets')select.add(new Option(ed,ed));
   if([...select.options].some(o=>o.value===old))select.value=old;
  }
 }
}
$('action').onchange=configure;configure();
function ensure(epoch){if(epoch!==generation||!allowed()||controller?.signal.aborted)throw Error('Local diagnostic canceled or adult mode changed.');}
function display(){
 if(!session)return;const r=session.receipt();$('receipt').value=JSON.stringify(r,null,2);$('stage').textContent=r.phase+' · unverified operator diagnostic';
 for(const role of roles){const f=session.frame(role),c=$(role+'Lcd');try{c.width=f.width;c.height=f.height;c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(f.bytes),f.width,f.height),0,0);}finally{f.bytes.fill(0);}}
 const stages={prepare:'Record baseline and attach',linked:'Seal UART and record native after-state',post:'Fresh native instance reload',reloaded:r.observations.reloaded?'Restore exact baseline':'Record native reload observation','rolled-back':'Record native rollback observation'};
 $('next').textContent=stages[r.phase]??'Diagnostic stopped';$('next').disabled=!stages[r.phase]||busy||r.phase==='rolled-back'&&Boolean(r.observations['rolled-back']);
 $('noteLabel').hidden=r.phase==='post'||r.phase==='reloaded'&&Boolean(r.observations.reloaded);
 $('downloadDisplaced').disabled=r.phase!=='rolled-back'||busy;
 for(const btn of document.querySelectorAll('[data-export-role]'))btn.disabled=busy||!['post','reloaded','rolled-back'].includes(r.phase)||!r.checkpoints[btn.dataset.exportStage]?.[btn.dataset.exportRole]?.length;
}
function fail(error){stopPlay();status(error?.message??'Native diagnostic refused.');if(session?.receipt().phase==='closed'){reset('Native diagnostic stopped and local data discarded.');}else if(session)display();}
async function run(fn){if(busy||!session||!allowed())return;stopPlay();busy=true;const epoch=generation;try{ensure(epoch);await fn();ensure(epoch);status('Diagnostic stage recorded; no transfer gate changed.');}catch(e){if(epoch===generation)fail(e);}finally{if(epoch===generation){busy=false;display();}}}
const read=async(file,max,exact=false)=>{if(!file||file.size<1||file.size>max||exact&&file.size!==max)throw Error('Select exact local file size.');return new Uint8Array(await file.arrayBuffer());};
$('open').onclick=async()=>{
 if(busy||session||!allowed())return;if(!$('authorized').checked){status('Confirm disposable file authorization first.');return;}
 const epoch=++generation;controller=new AbortController();busy=true;$('setup').disabled=true;$('cancel').disabled=false;let owned=[],candidate=null;
 function fixtureInput(r){const keyText=$(r+'Key').value.trim();if(keyText&&!/^[0-9a-fA-F]{1,8}$/.test(keyText))throw Error('Local key must be 1–8 hexadecimal digits.');return {model:$(r+'Edition').value==='my-lab'?'mylab':'paradise',edition:$(r+'Edition').value,revision:$(r+'Revision').value.trim(),sha256:$(r+'Hash').value.trim().toLowerCase(),reviewRef:$(r+'Ref').value.trim(),key:keyText?Number.parseInt(keyText,16):undefined,file:$(r+'Rom').files?.[0]};}
 try{
  const action=$('action').value,inputs=Object.fromEntries(roles.map(r=>[r,fixtureInput(r)])),resumeWanted=$('coldResume').checked,priorReceipt=$('priorReceipt').value,checkpointFiles=Object.fromEntries(['baseline','post'].map(stage=>[stage,Object.fromEntries(roles.map(r=>[r,$(r+(stage==='baseline'?'Baseline':'Post')).files?.[0]]))])),jf=$('candidateJs').files?.[0],wf=$('candidateWasm').files?.[0];
  for(const r of roles)$(r+'Key').value='';
  const js=await read(jf,65536);owned.push(js);ensure(epoch);const wasm=await read(wf,2*1024*1024);owned.push(wasm);ensure(epoch);
  for(const r of roles){inputs[r].firmware=await read(inputs[r].file,0x1000000,true);owned.push(inputs[r].firmware);delete inputs[r].file;ensure(epoch);}
  candidate=await openParadiseStockOperator({js,wasm,action,authorized:true,...inputs,signal:controller.signal});try{ensure(epoch);if(resumeWanted){const imported={receiptText:priorReceipt,baseline:{},post:{}};for(const stage of ['baseline','post'])for(const r of roles){const file=checkpointFiles[stage][r];if(file){const bytes=await read(file,64*1024*1024);owned.push(bytes);imported[stage][r]=bytes;ensure(epoch);}}await candidate.resumeCold(imported);ensure(epoch);}}catch(e){candidate.dispose();throw e;}session=candidate;candidate=null;
  eraseInputs();$('workspace').hidden=false;status(resumeWanted?'Fresh native guests restored from matching local checkpoints. Record reload observation.':'Two isolated native guests opened. Prepare native menus, then record baseline.');
 }catch(e){if(epoch===generation){const message=typeof e?.message==='string'&&/^(Select|Provide|Require|Explicitly|Wrong|This isolated|Food|Native My Lab|Provided firmware|Compiled diagnostic|Operator fixture|Local key)/.test(e.message)?e.message:'Native guest refused the local fixture; check the reviewed dump and owner-supplied key.';reset(message);}}
 finally{candidate?.dispose();for(const bytes of owned)bytes.fill(0);if(epoch===generation){busy=false;display();}}
};
$('cancel').onclick=()=>reset();
$('step').onclick=()=>void run(()=>session.step(100));
$('second').onclick=()=>void run(()=>session.step(1000));
for(const button of document.querySelectorAll('[data-role]'))button.onclick=()=>void run(()=>session.press(button.dataset.role,Number(button.dataset.mask||0),Number(button.dataset.wheel||0)));
$('pause').onclick=stopPlay;
$('play').onclick=()=>{if(playing||busy||!session||!allowed())return;playing=true;last=performance.now();carry=0;const loop=now=>{if(!playing)return;if(!allowed()){reset('Adult mode changed.');return;}try{carry+=Math.min(40,Math.max(0,now-last));last=now;const count=Math.floor(carry);carry-=count;if(count)session.step(count);display();frameId=requestAnimationFrame(loop);}catch(e){fail(e);}};frameId=requestAnimationFrame(loop);};
$('next').onclick=()=>void run(async()=>{const r=session.receipt(),note=$('note').value.trim();
 if(r.phase==='prepare')await session.baseline(note);
 else if(r.phase==='linked')await session.seal(note);
 else if(r.phase==='post')await session.reload();
 else if(r.phase==='reloaded'){if(!r.observations.reloaded)await session.recordReload(note);else await session.rollback();}
 else if(r.phase==='rolled-back')await session.recordRollback(note);
 $('note').value='';
});
function downloadLocal(bytes,name,mime='application/octet-stream'){const url=URL.createObjectURL(new Blob([bytes],{type:mime})),a=document.createElement('a');a.href=url;a.download=name;a.click();if(bytes instanceof Uint8Array)bytes.fill(0);setTimeout(()=>URL.revokeObjectURL(url),2000);}
for(const btn of document.querySelectorAll('[data-export-role]'))btn.onclick=()=>{if(!session||busy||!allowed())return;try{const {exportRole:r,exportStage:s}=btn.dataset;downloadLocal(session.checkpoint(r,s),'paradise-disposable-'+r+'-'+s+'.ppsave');}catch(e){fail(e);}};
$('saveReceipt').onclick=()=>{if(!allowed()||!$('receipt').value)return;downloadLocal($('receipt').value,'paradise-disposable-receipt.json','application/json');};
$('downloadDisplaced').onclick=()=>{if(!session||busy||!allowed())return;try{const bytes=session.displaced('receiver'),url=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));const a=document.createElement('a');a.href=url;a.download='paradise-disposable-displaced.ppsave';a.click();bytes.fill(0);setTimeout(()=>URL.revokeObjectURL(url),2000);}catch(e){fail(e);}};
$('copy').onclick=async()=>{if(!allowed())return;try{await navigator.clipboard.writeText($('receipt').value);status('Local diagnostic receipt copied.');}catch{status('Clipboard unavailable; select the receipt text.');}};
window.addEventListener('storage',e=>{if(e.key==='tama-all:kids-lock:v1'&&e.newValue!==null){try{if(JSON.parse(e.newValue)?.active!==false)reset('Adult lock enabled.');}catch{reset('Adult lock changed.');}}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPlay();});
window.addEventListener('pagehide',()=>reset());
