import init,{BrowserCore} from './pocketpet_wasm.js';
import {NetWire} from './net-wire.mjs';
const guests={}, opening=new Set(), controls={}, pending={};
let then=performance.now(),lastMessage='';
const reply=(type,fields={})=>postMessage({type,...fields});
let socket, bus, roomTimer;
const detach = () => { clearTimeout(roomTimer); const s=socket; socket=undefined; bus?.close(); bus=undefined; s?.close(); cancelInputs(); };
const armTimeout = () => { clearTimeout(roomTimer); roomTimer=setTimeout(()=>netClose('Connection timed out.'),12000); };
function netClose(message) { try { detach(); reply('wire',{message}); } catch { stopGuests(); } }
const queueCapacity = 4;
const releaseUs = 40_000;

function startNext(which) {
  const control = controls[which], guest = guests[which];
  while (!control.remaining && control.queue.length) {
    const mask = control.queue.shift();
    if (mask >= 16) {
      guest.input(0, mask === 16 ? 1 : -1);
    } else {
      guest.input(mask, 0);
      control.pressed = true;
      control.remaining = mask === 8 ? 900_000 : 120_000;
    }
  }
}

function cancelInputs() {
  for (const [which, control] of Object.entries(controls)) {
    control.queue.length = 0;
    if (!control.pressed) continue;
    guests[which].input(0, 0);
    control.pressed = false;
    control.remaining = releaseUs;
  }
}

function stopGuests() {
  clearTimeout(roomTimer); const s=socket; socket=undefined; bus=undefined; s?.close();
  lastMessage = '';
  for (const [which, guest] of Object.entries(guests)) {
    delete controls[which];
    delete pending[which];
    delete guests[which];
    guest.free();
    reply('bootError', {which});
  }
  reply('wire', {message:'Diagnostic stopped; no result was saved.'});
}

function advanceGuests(us) {
 const guest=guests.para, control=controls.para;
 if(!guest)return;
 let step=us;
 if(socket) {
   if(!bus)return;
   const completed=bus.completed;
   control.priorCompleted ??= completed;
   step=(completed-control.priorCompleted)*1000;
   control.priorCompleted=completed;
   if(step && control.remaining){control.remaining=Math.max(0,control.remaining-step);if(!control.remaining&&control.pressed){guest.input(0,0);control.pressed=false;control.remaining=releaseUs;}}
   if(!control.remaining) startNext('para');
   bus.pulse();
   if(bus.closed) netClose('Link stopped: '+bus.reason);
   return;
 }
 while(step>0) {
   const slice=control.remaining ? Math.min(step,control.remaining):step;
   if(!control.remaining) startNext('para');
   const run=control.remaining?Math.min(slice,control.remaining):slice;
   guest.tick(run);guest.wire_take();step-=run;
   if(control.remaining) {
     control.remaining-=run;
     if(!control.remaining&&control.pressed){guest.input(0,0);control.pressed=false;control.remaining=releaseUs;}
   }
 }
}
function joinRoom(code){
 if(socket||!guests.para||!/^[A-Za-z0-9_-]{22,64}$/.test(code)) return;
 const base=new URL('./room/'+code,self.location.href);
 base.protocol=base.protocol==='https:'?'wss:':'ws:';
 const s=new WebSocket(base);socket=s;s.binaryType='arraybuffer';armTimeout();
 reply('wire',{message:'Waiting for the second Paradise…'});
 s.onmessage=({data})=>{
   if(socket!==s)return;armTimeout();
   try {
     if(data==='READY'&&!bus){
       cancelInputs();controls.para.priorCompleted=0;
       bus=new NetWire(guests.para,m=>{if(s.bufferedAmount>8192)throw Error('Backpressure');s.send(m);});
       reply('wire',{message:'Cable ready. Start the in-game link on both phones.'});
     } else if(bus&&data instanceof ArrayBuffer)bus.receive(data);
     else netClose('Unexpected server message.');
   } catch { netClose('Could not open virtual cable.'); }
 };
 s.onerror=()=>{if(socket===s)netClose('Could not reach the relay.');};
 s.onclose=()=>{if(socket===s)netClose('Peer disconnected.');};
}
async function open(which, model, bytes){
 if(opening.has(which)||guests[which])return;
 opening.add(which);
 let c,raw;
 try{
  if(!(bytes instanceof ArrayBuffer)||bytes.byteLength!==16777216)throw Error();
  raw=new Uint8Array(bytes);reply('busy',{which});await init();c=new BrowserCore();
  if(model!=='paradise'||which!=='para')throw Error('Paradise only');
  // Caller-provided image must be supported by the existing core. No extra
  // firmware loader, key lookup, or protected-image workaround is bundled.
  c.load_paradise(raw,0,false);
  raw.fill(0);raw=null;guests[which]=c;controls[which]={queue:[],remaining:0,pressed:false};reply('ready',{which,width:c.width()});c=null;
 }catch{raw?.fill(0);c?.free();reply('bootError',{which});}
 finally{opening.delete(which);then=performance.now();}
}
globalThis.onmessage=({data:m})=>{
 if(m.type==='join'){joinRoom(m.code);return;}
 if(m.type==='detach'){netClose('Virtual cable closed.');return;}
 if(m.which!=='para')return;
 if(m.type==='open'&&m.model==='paradise')void open(m.which,m.model,m.bytes);
 if(m.type==='pulse'&&guests[m.which]&&[1,2,4,8,16,32].includes(m.mask)){
   const control=controls[m.which];
   if(control.queue.length>=queueCapacity)return;
   control.queue.push(m.mask);
   try{if(!socket)startNext(m.which);}catch{stopGuests();}
 }
  if(m.type==='frameShown')pending[m.which]=false;
};
setInterval(()=>{
 const now=performance.now(),us=Math.min(16000,Math.max(0,Math.floor((now-then)*1000)));then=now;
 if(!us)return;
 try{
  advanceGuests(us);
  for(const [which,c] of Object.entries(guests)){
   if(pending[which])continue;
   pending[which]=true;const frame=c.frame();
   postMessage({type:'frame',which,frame:frame.buffer},[frame.buffer]);
  }
 }catch{stopGuests();}
},16);


