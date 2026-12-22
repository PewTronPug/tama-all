import {openPierceReadOnly} from './ps-pierce-stock-readonly.mjs';
const $=id=>document.getElementById(id),adult=()=>{if(!window.TamaKidsRoute||window.TamaKidsRoute.locked||window.TamaKidsRoute.redirect||window.TamaKidsRoute.play)return false;try{const raw=localStorage.getItem('tama-all:kids-lock:v1');return raw===null||JSON.parse(raw)?.active===false;}catch{return false;}};
const status=t=>$('status').textContent=t,stamp=()=>$('fixtureMode').value==='synthetic'?'SYNTHETIC TEST ONLY':'STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED';
let guest=null,busy=false,playing=false,opening=false,raf=0,epoch=0,fresh=null;const keys=new Map();
function pause(){playing=false;cancelAnimationFrame(raf);keys.clear();try{guest?.input(0);}catch{}}
function clearFiles(){for(const id of ['firmware','media','capture','baselineFile'])$(id).value='';$('authorized').checked=false;}
function discard(msg,error=null){epoch++;pause();guest?.close();guest=null;busy=playing=opening=false;fresh=null;clearFiles();$('setup').disabled=false;$('workspace').hidden=true;$('cancel').disabled=true;$('receipt').value=error?JSON.stringify({stamp:stamp(),model:'ps',error,guestVerified:false,unlocks:false},null,2):'';$('lcd').getContext('2d').clearRect(0,0,128,128);status(msg);}
function fail(e){discard(e.message,e.message);}
function allow(){if(!adult()){discard('Adult workspace closed.');return false;}return Boolean(guest&&!busy);}
function render(){if(!guest)return;const p=guest.probe(),r=guest.receipt(),quiet=!p.fault&&!p.mounted&&!p.selected&&!p.pending&&p.selectHigh,active=playing||busy;
 $('lcd').getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(guest.frame()),128,128),0,0);
 $('probe').textContent=(p.mounted?'Mounted read-only':'Empty slot')+' · '+(p.selected||p.pending?'bus busy':p.selectHigh?'bus quiet':'select low')+' · guest data reads '+p.dataReads+' · consumed '+p.consumed+'/'+p.offered+' · cycle '+p.cycle;
 $('baseline').disabled=active||!quiet||p.used;
 $('mount').disabled=active||!quiet||p.used||!r.baseline||r.baseline.revision!==p.revision||r.baseline.cycle!==p.cycle;
 $('eject').disabled=active||!p.mounted||p.selected||p.pending||p.fault||!p.selectHigh;
 $('post').disabled=active||!quiet||!p.used||!r.baseline||Boolean(r.post);
 $('fresh').disabled=active||!r.post||Boolean(fresh);
 $('receipt').value=JSON.stringify({...r,fresh},null,2);
}
function tick(us){if(!allow())return;try{guest.tick(us);render();}catch(e){fail(e);}}
function loop(){if(!playing||document.hidden)return;tick(8000);if(playing)raf=requestAnimationFrame(loop);}
$('step').onclick=()=>{pause();tick(100);};$('play').onclick=()=>{if(!allow()||playing)return;playing=true;render();raf=requestAnimationFrame(loop);};$('pause').onclick=()=>{pause();render();};
for(const button of document.querySelectorAll('[data-mask]')){
 const apply=()=>{if(allow()){guest.input([...keys.values()].reduce((a,b)=>a|b,0));render();}};
 button.addEventListener('pointerdown',e=>{if(!allow())return;e.preventDefault();button.setPointerCapture(e.pointerId);keys.set(e.pointerId,Number(button.dataset.mask));apply();});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,e=>{keys.delete(e.pointerId);apply();});
}
$('cancel').onclick=()=>discard('Disposable guest and files discarded.');
$('open').onclick=async()=>{if(opening||guest||!adult())return;const mine=++epoch,files=['firmware','media','capture','baselineFile'].map(k=>$(k).files?.[0]),review={model:'ps',revision:$('revision').value.trim(),firmwareSha256:$('firmwareHash').value.trim().toLowerCase(),mediaSha256:$('mediaHash').value.trim().toLowerCase(),captureSha256:$('captureHash').value.trim().toLowerCase()},authorized=$('authorized').checked,baselineSha256=$('baselineHash').value.trim().toLowerCase()||undefined,fixtureMode=$('fixtureMode').value;
 opening=true;$('setup').disabled=true;$('cancel').disabled=false;let candidate=null,buffers=[];
 try{if(!authorized||files[0]?.size!==0x800000||files[1]?.size!==0x40000||!files[2]?.size||files[2].size>1024*1024||files[3]&&(!files[3].size||files[3].size>16*1024*1024))throw Error('Confirm exact authorized P’s, original media and reviewed reference.');
  const response=await fetch('./ps-pierce-stock-readonly.wasm',{redirect:'error',credentials:'omit'});if(!response.ok)throw Error('Pinned native P’s candidate unavailable.');
  buffers=await Promise.all(files.map(async f=>f?new Uint8Array(await f.arrayBuffer()):null));const binary=new Uint8Array(await response.arrayBuffer());if(mine!==epoch||!adult())return;
  const [firmware,media,capture,baseline]=buffers;candidate=await openPierceReadOnly({binary,firmware,media,capture,baseline,baselineSha256,review,authorized,fixtureMode});if(mine!==epoch||!adult())return;
  guest=candidate;candidate=null;clearFiles();$('workspace').hidden=false;status('Fresh disposable native P’s opened. No card mounted.');render();
 }catch(e){if(mine===epoch)fail(e);}finally{candidate?.close();for(const b of buffers)b?.fill(0);if(mine===epoch)opening=false;}
};
for(const [id,stage] of [['baseline','baseline'],['post','post']])$(id).onclick=async()=>{if(!allow())return;pause();const mine=epoch;busy=true;
 try{await guest.snapshot(stage);if(mine===epoch&&adult())status(stage==='baseline'?'Quiet baseline captured.':'Detached post-read checkpoint captured.');}
 catch(e){if(mine===epoch)status(e.message);}finally{if(mine===epoch){busy=false;render();}}};
$('mount').onclick=()=>{if(!allow())return;pause();try{status(guest.mount()?'One original card mounted read-only.':'Slot changed or busy; capture a new quiet baseline.');render();}catch(e){fail(e);}};
$('eject').onclick=()=>{if(!allow())return;pause();try{status(guest.eject()?'Original card ejected; cannot reinsert.':'Native bus busy; eject refused.');render();}catch(e){fail(e);}};
$('fresh').onclick=async()=>{if(!allow())return;pause();busy=true;const mine=epoch;try{const data=await guest.verifyFresh();if(mine===epoch&&adult()){fresh=data;status('Both isolated native checkpoints recaptured exactly. No stock or browser cold proof.');}}catch(e){if(mine===epoch)status(e.message);}finally{if(mine===epoch){busy=false;render();}}};
$('download').onclick=()=>{if(!adult()||!$('receipt').value)return;const a=document.createElement('a'),u=URL.createObjectURL(new Blob([$('receipt').value],{type:'application/json'}));a.href=u;a.download='ps-pierce-readonly-diagnostic.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
window.addEventListener('storage',e=>{if(e.key!=='tama-all:kids-lock:v1')return;let denied=false;try{denied=e.newValue!==null&&JSON.parse(e.newValue)?.active!==false;}catch{denied=true;}if(denied)discard('Adult workspace closed.');});window.addEventListener('pagehide',()=>discard('Page closed.'));document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();if(!busy)render();}});if(!adult())discard('Adult workspace required.');
