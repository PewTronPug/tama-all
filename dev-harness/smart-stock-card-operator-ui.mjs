import {runGeneratedSmartDetachedRestore} from './smart-stock-card-readonly-restore-runner.mjs';
import {openSmartStockReadOnly} from './smart-stock-card-readonly.mjs';
import {wireSmartScreen} from '../smart-local/touch-zones.mjs';
const $=id=>document.getElementById(id),inputs=['firmware','card','capture'];
const adult=()=>{if(!window.TamaKidsRoute||window.TamaKidsRoute.locked||window.TamaKidsRoute.redirect||window.TamaKidsRoute.play)return false;
 try{const raw=localStorage.getItem('tama-all:kids-lock:v1');return raw===null||JSON.parse(raw)?.active===false;}catch{return false;}};
let guest=null,opening=false,pending=false,playing=false,raf=0,epoch=0,home=false;const pointers=new Map();
const status=t=>$('status').textContent=t;
function fields(){for(const k of inputs)$(k).value='';$('authorized').checked=false;}
function pause(){playing=false;cancelAnimationFrame(raf);pointers.clear();home=false;try{guest?.input(0);}catch{}}
function reset(message,receipt=null){epoch++;pause();guest?.close();guest=null;opening=pending=false;$('generatedRestore').disabled=false;fields();$('setup').disabled=false;$('workspace').hidden=true;$('cancel').disabled=true;$('receipt').value=receipt?JSON.stringify(receipt,null,2):'';$('note').value='';$('lcd').getContext('2d').clearRect(0,0,128,128);status(message);}
function fail(err){const msg=err?.message||String(err);reset(msg,{stamp:'STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED',model:'smart',error:msg,guestVerified:false,unlocks:false});}
function paint(){if(!guest)return;const data=guest.frame();if(data)$('lcd').getContext('2d').putImageData(new ImageData(data,128,128),0,0);}
function render(){if(!guest)return;$('generatedRestore').disabled=true;const p=guest.probe(),r=guest.receipt();$('probe').textContent='Card '+(p.mounted?'mounted read-only':'empty')+' · native card reads '+(p.ejected?r.cardReads:p.nativeCardReads)+' · cycle '+p.guestCycles+' · '+(p.chipSelected||p.pendingCardBytes||p.internalNorBusy?'bus busy':'bus quiet');
 $('baseline').disabled=playing||pending||Boolean(r.baseline)||p.mountedOnce;
 $('mount').disabled=playing||pending||!r.baseline||p.mountedOnce;
 $('eject').disabled=playing||pending||!p.mounted;
 $('post').disabled=playing||pending||!p.ejected||Boolean(r.post);
 $('rollback').disabled=playing||pending||!r.post||Boolean(r.rollbackProof);$('recoverDisplaced').disabled=playing||pending||!r.displacedRecoveryAvailable;
 $('receipt').value=JSON.stringify({...r,operatorObservation:$('note').value.trim(),observationIndependentlyVerified:false},null,2);
}
function allow(){if(!adult()){reset('Adult workspace closed.');return false;}return Boolean(guest&&!pending);}
function touch(){if(!allow())return;let mask=home?16:0;for(const v of pointers.values())mask|=v;try{guest.input(mask);}catch(e){fail(e);}}
wireSmartScreen($('lcd'),{pointer:pointers,input:touch,enabled:()=>Boolean(guest&&adult()&&!pending&&!document.hidden)});
$('home').addEventListener('pointerdown',e=>{if(!allow())return;e.preventDefault();$('home').setPointerCapture(e.pointerId);home=true;touch();});
for(const t of ['pointerup','pointercancel','lostpointercapture'])$('home').addEventListener(t,()=>{home=false;touch();});
function tick(){if(!allow())return;try{guest.tick(20000);paint();render();}catch(e){fail(e);}}
function loop(){if(!playing||document.hidden)return;tick();if(playing)raf=requestAnimationFrame(loop);}
$('step').onclick=()=>{pause();tick();};
$('play').onclick=()=>{if(!allow()||playing)return;playing=true;render();raf=requestAnimationFrame(loop);};
$('pause').onclick=()=>{pause();render();};
$('cancel').onclick=()=>reset('Disposable files and native guest discarded.');
$('open').onclick=async()=>{
 if(opening||guest||!adult())return;
 const mine=++epoch,files=inputs.map(k=>$(k).files?.[0]),review={edition:$('edition').value.trim(),revision:$('revision').value.trim(),firmwareSha256:$('firmwareSha256').value.trim().toLowerCase(),cardSha256:$('cardSha256').value.trim().toLowerCase(),captureSha256:$('captureSha256').value.trim().toLowerCase()},authorized=$('authorized').checked;
 opening=true;$('generatedRestore').disabled=true;$('setup').disabled=true;$('cancel').disabled=false;status('Checking exact local fixture identities…');
 try{
  if(!authorized||files[0]?.size!==16*1024*1024||![0x20000,0x100000,0x200000].includes(files[1]?.size)||!(files[2]?.size>0&&files[2].size<=1024*1024))throw Error('Confirm authorization and exact bounded firmware/card/capture files.');
  const response=await fetch('./smart-stock-card-readonly.wasm',{redirect:'error',credentials:'omit'});if(!response.ok)throw Error('Pinned read-only native candidate unavailable.');
  const [firmware,card,capture]=await Promise.all(files.map(async f=>new Uint8Array(await f.arrayBuffer()))),binary=new Uint8Array(await response.arrayBuffer());
  let candidate;
  try{if(mine!==epoch||!adult())return;candidate=await openSmartStockReadOnly({binary,firmware,card,capture,review,authorized});}
  finally{firmware.fill(0);card.fill(0);capture.fill(0);}
  if(mine!==epoch||!adult()){candidate?.close();return;}
  guest=candidate;fields();$('workspace').hidden=false;status('Fresh disposable native Smart opened. No card inserted.');paint();render();
 }catch(e){if(mine===epoch)fail(e);}finally{if(mine===epoch)opening=false;}
};
for(const [id,stage] of [['baseline','baseline'],['post','post-read']])$(id).onclick=async()=>{if(!allow())return;pause();const mine=epoch;pending=true;render();
 try{await guest.snapshot(stage);if(mine===epoch&&adult()){status(stage==='baseline'?'Quiet paired baseline hashes captured.':'Quiet post-read hashes captured; no stock proof.');}}
 catch(e){if(mine===epoch)status(e.message);}finally{if(mine===epoch){pending=false;render();}}};
for(const [id,action] of [['rollback','rollback'],['recoverDisplaced','recoverDisplaced']])$(id).onclick=async()=>{if(!allow())return;pause();const mine=epoch;pending=true;render();try{await guest[action]();if(mine===epoch&&adult())status(action==='rollback'?'Fresh native baseline restored; displaced state retained. No stock proof.':'Displaced native state recovered. No stock proof.');}catch(e){if(mine===epoch)status(e.message);}finally{if(mine===epoch){pending=false;paint();render();}}};
$('generatedRestore').onclick=async()=>{if(guest||opening||pending||!adult())return;const mine=++epoch;pending=true;$('generatedRestore').disabled=true;$('setup').disabled=true;$('cancel').disabled=false;$('receipt').value='';status('Running generated native read and paired restore…');try{const response=await fetch('./smart-stock-card-readonly-restore-generated.wasm',{redirect:'error',credentials:'omit'});if(!response.ok)throw Error('Pinned generated restore candidate unavailable.');const bytes=new Uint8Array(await response.arrayBuffer());if(mine!==epoch||!adult())return;const result=await runGeneratedSmartDetachedRestore(bytes);if(mine!==epoch||!adult())return;$('receipt').value=JSON.stringify(result,null,2);status('Generated actual read and native RTC/NOR restore passed. No stock proof.');}catch(e){if(mine===epoch)status(e.message);}finally{if(mine===epoch){pending=false;$('generatedRestore').disabled=false;$('setup').disabled=false;$('cancel').disabled=true;}}};
$('mount').onclick=()=>{if(!allow())return;pause();try{if(!guest.mount(guest.probe().revision)){status('Native slot is busy; advance real game and capture a new quiet baseline.');render();return;}status('Original card mounted read-only. No install verified.');render();}catch(e){fail(e);}};
$('eject').onclick=()=>{if(!allow())return;pause();try{if(!guest.eject(guest.probe().revision)){status('Native card bus is busy; ejection refused.');return;}status('Read-only card ejected; cannot reinsert in this guest.');render();}catch(e){fail(e);}};
$('note').oninput=render;
$('download').onclick=()=>{if(!adult()||!$('receipt').value)return;const a=document.createElement('a'),u=URL.createObjectURL(new Blob([$('receipt').value],{type:'application/json'}));a.href=u;a.download='smart-readonly-diagnostic.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
window.addEventListener('storage',e=>{if(e.key!=='tama-all:kids-lock:v1')return;let denied=false;try{denied=e.newValue!==null&&JSON.parse(e.newValue)?.active!==false;}catch{denied=true;}if(denied)reset('Adult workspace closed.');});
window.addEventListener('pagehide',()=>reset('Page closed.'));document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();render();}});
if(!adult())reset('Adult workspace required.');
