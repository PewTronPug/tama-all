import {openIdStockNative,replayIdStockNative} from './id-stock-native.mjs';
const $=id=>document.getElementById(id),adult=()=>{if(!window.TamaKidsRoute||window.TamaKidsRoute.locked||window.TamaKidsRoute.redirect||window.TamaKidsRoute.play)return false;try{const raw=localStorage.getItem('tama-all:kids-lock:v1');return raw===null||JSON.parse(raw)?.active===false;}catch{return false;}};
const status=t=>$('status').textContent=t,receipt=r=>$('receipt').value=JSON.stringify({stamp:($('fixtureMode').value==='synthetic'?'SYNTHETIC TEST ONLY':'STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED'),model:'id',...r,guestVerified:false,unlocks:false},null,2),paint=(id,frame)=>$(id).getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(frame),128,128),0,0);
let guest=null,baseline=null,rom=null,binary=null,review=null,opening=false,busy=false,playing=false,raf=0,epoch=0;
const masks=new Map();
function pause(){playing=false;cancelAnimationFrame(raf);masks.clear();try{guest?.input(0);}catch{}}
function discard(msg,err=null){epoch++;pause();guest?.free();rom?.fill(0);guest=baseline=rom=binary=review=null;opening=busy=false;$('setup').disabled=false;$('trace').disabled=false;$('operator').hidden=$('frames').hidden=true;$('cancel').disabled=true;$('replay').disabled=true;$('authorized').checked=false;$('firmware').value=$('capture').value=$('hashes').textContent='';$('receipt').value='';for(const id of ['lcd','before','after','fresh','rollback'])$(id).getContext('2d').clearRect(0,0,128,128);if(err)receipt({error:err});status(msg);}
function fail(e){discard(e.message,e.message);}
function allow(){if(!adult()){discard('Adult workspace closed.');return false;}return Boolean(guest&&!busy);}
function invalidate(){baseline=null;$('hashes').textContent='';$('replay').disabled=true;}
function render(){if(!guest)return;paint('lcd',guest.frame());$('cycles').textContent='Native cycles: '+guest.cycles();$('baseline').disabled=playing||busy;$('replay').disabled=playing||busy||!baseline;}
function tick(){if(!allow())return;try{invalidate();guest.tick(100000);render();}catch(e){fail(e);}}
function loop(){if(!playing||document.hidden)return;tick();if(playing)raf=requestAnimationFrame(loop);}
$('step').onclick=()=>{pause();tick();};$('play').onclick=()=>{if(!allow()||playing)return;playing=true;invalidate();render();raf=requestAnimationFrame(loop);};$('pause').onclick=()=>{pause();render();};
for(const button of document.querySelectorAll('[data-mask]')){
 button.addEventListener('pointerdown',e=>{if(!allow())return;e.preventDefault();button.setPointerCapture(e.pointerId);masks.set(e.pointerId,Number(button.dataset.mask));invalidate();guest.input([...masks.values()].reduce((a,b)=>a|b,0));});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,e=>{if(!allow())return;masks.delete(e.pointerId);guest.input([...masks.values()].reduce((a,b)=>a|b,0));});
}
$('cancel').onclick=()=>discard('Disposable guest and local fixture buffers discarded.');
$('open').onclick=async()=>{if(opening||guest||!adult())return;const mine=++epoch,f=$('firmware').files?.[0],firmwareSha256=$('firmwareHash').value.trim().toLowerCase(),revision=$('revision').value.trim(),fixtureMode=$('fixtureMode').value,authorized=$('authorized').checked;opening=true;$('setup').disabled=true;$('cancel').disabled=false;
 let r=null,candidate=null;
 try{if(!authorized||f?.size!==0x400000||!revision||revision.length>120)throw Error('Exact authorized original 4 MiB file and reviewed revision required.');
  const response=await fetch('./id-stock-native.wasm',{redirect:'error',credentials:'omit'});if(!response.ok)throw Error('Pinned original iD native software unavailable.');
  const bytes=new Uint8Array(await response.arrayBuffer());r=new Uint8Array(await f.arrayBuffer());if(mine!==epoch||!adult())return;
  candidate=await openIdStockNative({binary:bytes,firmware:r,firmwareSha256,authorized:true});if(mine!==epoch||!adult())return;
  guest=candidate;candidate=null;rom=r;r=null;binary=bytes;review={firmwareSha256,revision,fixtureMode};$('firmware').value='';$('authorized').checked=false;$('operator').hidden=false;status('Fresh original iD native guest opened.');render();
 }catch(e){if(mine===epoch)fail(e);}finally{candidate?.free();r?.fill(0);if(mine===epoch)opening=false;}
};
$('baseline').onclick=async()=>{if(!allow())return;pause();const mine=epoch;busy=true;try{const cp=await guest.capture();if(mine!==epoch||!adult())return;baseline=cp;$('hashes').textContent='State SHA-256: '+cp.stateSha256+' · Flash SHA-256: '+cp.flashSha256;status('Quiet native baseline captured.');}catch(e){if(mine===epoch)status(e.message);}finally{if(mine===epoch){busy=false;render();}}};
$('replay').onclick=async()=>{if(!allow()||!baseline)return;pause();const mine=epoch,f=$('capture').files?.[0],captureSha256=$('traceHash').value.trim().toLowerCase(),cp=baseline,owned={binary,firmware:rom,...review};busy=true;$('trace').disabled=true;render();let capture=null;
 try{if(!f?.size||f.size>1024*1024)throw Error('Select exact independently reviewed original iD capture.');capture=new Uint8Array(await f.arrayBuffer());if(mine!==epoch||!adult())return;
  const result=await replayIdStockNative({...owned,baseline:cp,capture,captureSha256,authorized:true,signal:{get aborted(){return mine!==epoch||!adult();}}});if(mine!==epoch||!adult())return;
  for(const [id,frame] of [['before',result.beforeFrame],['after',result.afterFrame],['fresh',result.coldFrame],['rollback',result.rollbackFrame]])paint(id,frame);
  $('frames').hidden=false;receipt(result.receipt);status('Native trace replay completed; independent guest-menu and browser cold-reload proof still required.');
 }catch(e){if(mine===epoch){$('frames').hidden=true;receipt({error:e.message});status(e.message);}}finally{capture?.fill(0);if(mine===epoch){busy=false;$('trace').disabled=false;$('capture').value='';render();}}
};
$('download').onclick=()=>{if(!adult()||!$('receipt').value)return;const a=document.createElement('a'),u=URL.createObjectURL(new Blob([$('receipt').value],{type:'application/json'}));a.href=u;a.download='original-id-ir-diagnostic.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
window.addEventListener('storage',e=>{if(e.key!=='tama-all:kids-lock:v1')return;let denied=false;try{denied=e.newValue!==null&&JSON.parse(e.newValue)?.active!==false;}catch{denied=true;}if(denied)discard('Adult workspace closed.');});window.addEventListener('pagehide',()=>discard('Page closed.'));document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();if(!busy)render();}});if(!adult())discard('Adult workspace required.');
