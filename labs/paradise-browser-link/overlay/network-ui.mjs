const g=id=>document.getElementById(id);
const worker=new Worker(new URL('./net-worker.mjs',import.meta.url),{type:'module'});
const send=(type,extra={})=>worker.postMessage({type,...extra});
const say=s=>{g('status').textContent=s;};
let ready=false;
g('create').onclick=()=>{
  const b=crypto.getRandomValues(new Uint8Array(16));
  g('code').value=btoa(String.fromCharCode(...b)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
};
g('file').onchange=async()=>{
  const f=g('file').files[0];
  if(!f||f.size!==16777216){say('Choose a local 16 MiB image.');return;}
  g('file').disabled=true;
  try{const bytes=await f.arrayBuffer();worker.postMessage({type:'open',which:'para',model:'paradise',bytes},[bytes]);}
  catch{g('file').disabled=false;say('Could not read the file.');}
};
worker.onmessage=({data:m})=>{
  if(m.type==='ready'){ ready=true;g('lcd').width=m.width;g('join').disabled=false;say('Paradise ready.'); }
  if(m.type==='busy')say('Preparing locally…');
  if(m.type==='bootError'){ready=false;g('join').disabled=true;g('file').disabled=false;say('Paradise could not start or was discarded.');}
  if(m.type==='wire')say(m.message);
  if(m.type==='frame'){const c=g('lcd');c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(m.frame),c.width,c.height),0,0);send('frameShown',{which:'para'});}
};
g('join').onclick=()=>{
  const code=g('code').value.trim();
  if(!ready||!/^[A-Za-z0-9_-]{22,64}$/.test(code)){say('Enter a valid room code.');return;}
  send('join',{code});
};
g('leave').onclick=()=>send('detach');
document.querySelectorAll('[data-mask]').forEach(b=>b.onclick=()=>send('pulse',{which:'para',mask:Number(b.dataset.mask)}));
addEventListener('pagehide',()=>send('detach'));
