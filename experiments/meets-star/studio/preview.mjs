import {StudioCopy} from './client.mjs';
import {CAPS} from './replay-receipt.mjs';
const $=s=>document.querySelector(s), ctx=$('canvas').getContext('2d');
let replayReady=false,download=null;
const revoke=()=>{
  if(download)URL.revokeObjectURL(download);
  download=null;const a=$('#download-receipt');a.hidden=true;a.removeAttribute('href');
};
const status=$('#status');let leg=1, busy=false, ticket=0,outStable=false;
const hints={
 home:'On the awake adult: open Connection → App; prepare the link before pressing B on Visit.',
 waiting:'Press B with YES selected. When WAITING FOR APP CONNECT stays on the game screen, choose Try preset Star partner to try for a hatch, or Return home to skip the proposal.',
 'out-animation':"Wait for the animation to finish and for I'M OUT to stay on the game screen, then confirm below.",
 out:'Press A and wait for Go Back? to open. Use A to select YES, then choose Prepare local link while YES is still highlighted.',
 review:'The exchange finished. Watch the result in the game. Discarding leaves your original untouched.',
 discard:'The copy could not finish. Discard it without retrying.',
};
const enabled=()=>{
  const p=copy.phase, locked=copy.pending||busy;
  for(const b of document.querySelectorAll('[data-action],[data-key]')){
    const a=b.dataset.action;
    b.disabled=!!locked||!(b.dataset.key?['home','waiting','out','out-animation','review'].includes(p):
      a==='arm'?['home','out'].includes(p):a==='confirmOut'?p==='out-animation'&&outStable:
      a==='visit'?p==='waiting'&&leg===1:p==='waiting'&&leg===2);
  }
  $('#prepare-receipt').disabled=!!locked||p!=='review'||!replayReady;
  $('#close').disabled=!copy.worker&&!busy;
  for(const input of document.querySelectorAll('form input')) input.disabled=!!copy.worker||busy;
  $('form button').disabled=!!copy.worker||busy;
};
const copy=new StudioCopy(m=>{
  if(m.type==='progress'){status.textContent='Replaying this local trial: '+Math.round(m.done*100/m.total)+'%';return;}
  if(m.type==='receipt'){
    revoke();download=URL.createObjectURL(new Blob([m.bytes],{type:'application/octet-stream'}));
    const a=$('#download-receipt');a.href=download;a.hidden=false;
    status.textContent='Replay receipt ready. This is not a standalone save.';enabled();return;
  }
  if(m.type==='frame') {const changed=replayReady!==!!m.replayReady;replayReady=!!m.replayReady;ctx.putImageData(new ImageData(new Uint8ClampedArray(m.rgba.buffer),128),0,0);const next=!!m.outStable;if(next!==outStable||changed){outStable=next;enabled();}return;}
  if(m.type==='state'&&m.phase==='out-animation')leg=2;
  status.textContent=m.type==='error'?m.message:(m.phase==='waiting'&&leg===1?'Press B in the game to reach WAITING FOR APP CONNECT, then choose Start Visit.':hints[m.phase])??'Ready.';
  enabled();
});
$('form').onsubmit=async e=>{
  e.preventDefault();const n=++ticket;busy=true;enabled();
  try{
    const r=$('#rom').files[0],s=$('#save').files[0],q=$('#receipt-file').files[0];
    if(!r||r.size!==8388608||!s||s.size<8388608||s.size>41943040)throw Error('Select a compatible firmware and save.');
    if(q&&(q.size<176||q.size>CAPS.bytes))throw Error('Replay receipt size is invalid.');
    const [rb,sb,qb]=await Promise.all([r.arrayBuffer(),s.arrayBuffer(),q?.arrayBuffer()]);
    if(n!==ticket){for(const buffer of [rb,sb,qb])if(buffer)new Uint8Array(buffer).fill(0);return;}
    $('form').reset();
    leg=1;replayReady=false;revoke();copy.open(new Uint8Array(rb),new Uint8Array(sb),qb?new Uint8Array(qb):undefined);status.textContent='Opening the disposable copy…';
  }catch(e){if(n===ticket)status.textContent=e.message;}
  finally{if(n===ticket){busy=false;enabled();}}
};
$('#prepare-receipt').onclick=()=>{if(replayReady){try{copy.post('receipt');enabled();}catch(e){status.textContent=e.message;}}};
function discard(){
  ++ticket;busy=false;leg=1;outStable=false;replayReady=false;revoke();copy.close();
  $('form').reset();ctx.clearRect(0,0,128,128);
  status.textContent='Copy discarded. The original was not changed.';enabled();
}
$('#close').onclick=discard;
for(const b of document.querySelectorAll('[data-action],[data-key]'))b.onclick=()=>{
  if(b.dataset.action==='direct-star'&&!confirm('Send the experimental proposal from the preset Star partner to this disposable copy only?'))return;
  try{copy.post(b.dataset.action??'input',{mask:Number(b.dataset.key)});if(['return','direct-star','visit'].includes(b.dataset.action))status.textContent='Exchanging local data. You can discard the copy at any time.';enabled();}
  catch(e){status.textContent=e.message;}
};
window.addEventListener('pagehide',discard);
window.addEventListener('pageshow',({persisted})=>{if(persisted)discard();});
enabled();
