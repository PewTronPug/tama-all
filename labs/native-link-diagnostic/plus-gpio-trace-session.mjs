// Generated host waveform sender -> actual generated Plus Color GPIO input.
// This intentionally has no native TX endpoint or generic production link.
const MAGIC=0x504c5553,VERSION=6,MODEL=7,HEAD=25,HELLO=1,READY=2,TRACE=3,OBSERVED=4;
const HOST=1,RECEIVER=2,GROUPS=Object.freeze([Object.freeze([0xa5,0x3c]),Object.freeze([0x81,0x6e])]);
const MAX_SLICES=200,FIRMWARE='44f9aaaf5ea737f416e12f6ee70a30de654b5615ec87a1d97b4f2383670e5e8c',WAVEFORM='48476aec76def2c7cd60cdcef89efb1accc9d8550173271ca20b335940a278ee';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const roomBytes=id=>{if(typeof id!=='string'||!uuid.test(id))throw Error('Generated Plus Color diagnostic room required.');return Uint8Array.from(id.replaceAll('-','').match(/../g),s=>parseInt(s,16));};
const byteLength=Object.getOwnPropertyDescriptor(ArrayBuffer.prototype,'byteLength').get;
export class GeneratedPlusGpioTraceSession{
 #core;#role;#room;#send;#onClose;#ttl;#closed=false;#reason='';#localHello=false;#peerHello=false;#localReady=false;#peerReady=false;
 #completed=0;#pending=false;#slices=0;#wall=0;#mono=0;#timer=null;#busy=false;#started=false;
 constructor({role,room,core=null,send,onClose=()=>{},ttlMs=10000}){
  if(!['host-synthetic','native-receiver'].includes(role)||typeof send!=='function'||typeof onClose!=='function'||!Number.isInteger(ttlMs)||ttlMs<250||ttlMs>60000)throw Error('Bounded generated trace roles required.');
  if(role==='host-synthetic'?core!==null:core?.stamp!=='SYNTHETIC TEST ONLY'||core?.model!=='pluscolor'||core?.profile!=='plus-color-synthetic-gpio-width-v1'||core.firmwareSha256!==FIRMWARE||core.traceSha256!==WAVEFORM||typeof core.start!=='function')throw Error('Separate generated 4MiB Plus Color receiver only; host is never a native transmitter.');
  this.#core=core;this.#role=role==='host-synthetic'?HOST:RECEIVER;this.#room=roomBytes(room);this.#send=send;this.#onClose=onClose;this.#ttl=ttlMs;
 }
 #frame(kind,group=255,bytes=new Uint8Array()){
  if(this.#closed)throw Error('Generated GPIO trace closed.');
  const frame=new Uint8Array(HEAD+bytes.length),d=new DataView(frame.buffer);d.setUint32(0,MAGIC);frame[4]=VERSION;frame[5]=kind;frame[6]=MODEL;frame[7]=this.#role;frame.set(this.#room,8);frame[24]=group;frame.set(bytes,HEAD);this.#send(frame);
 }
 #clearTimer(){clearTimeout(this.#timer);this.#timer=null;}
 #deadline(){
  this.#wall=Date.now();this.#mono=performance.now();
  const check=()=>{if(this.#pending&&!this.#closed){if(!this.#valid())this.close('Generated GPIO trace expired.');else this.#timer=setTimeout(check,Math.max(1,this.#ttl-Math.max(Date.now()-this.#wall,performance.now()-this.#mono)));}};
  this.#clearTimer();this.#timer=setTimeout(check,this.#ttl);
 }
 #valid(){const w=Date.now()-this.#wall,m=performance.now()-this.#mono;return Number.isFinite(w)&&Number.isFinite(m)&&w>=0&&m>=0&&w<this.#ttl&&m<this.#ttl;}
 #activate(){if(this.#role===RECEIVER&&this.#localReady&&this.#peerReady&&!this.#started&&!this.#closed){this.#core.start();this.#started=true;}}
 #sendable(){return !this.#closed&&this.#localReady&&this.#peerReady&&this.#completed<GROUPS.length;}
 start(){if(this.#closed||this.#localHello)return false;this.#localHello=true;try{this.#frame(HELLO);return !this.#closed;}catch(e){return this.close(e.message);}}
 ready(){if(this.#closed||!this.#localHello||!this.#peerHello||this.#localReady)return false;this.#localReady=true;try{this.#frame(READY);this.#activate();return !this.#closed;}catch(e){return this.close(e.message);}}
 sendNext(){
  if(this.#role!==HOST||!this.#sendable()||this.#pending)return false;
  this.#pending=true;this.#deadline();try{this.#frame(TRACE,this.#completed,Uint8Array.from(GROUPS[this.#completed]));return !this.#closed;}catch(e){return this.close(e.message);}
 }
 receive(buffer){
  if(this.#closed)return false;
  try{
   if(!(buffer instanceof ArrayBuffer))return this.close('Invalid generated Plus Color frame.');
   const n=byteLength.call(buffer);if(n!==HEAD&&n!==HEAD+2)return this.close('Invalid generated Plus Color frame length.');
   const bytes=new Uint8Array(buffer),d=new DataView(buffer),kind=bytes[5],group=bytes[24];
   if(d.getUint32(0)!==MAGIC||bytes[4]!==VERSION||bytes[6]!==MODEL||bytes[7]!==3-this.#role||!this.#room.every((v,i)=>v===bytes[8+i]))return this.close('Wrong generated Plus Color model, waveform profile, role or room.');
   if(kind===HELLO){if(n!==HEAD||group!==255||this.#peerHello)return this.close('Malformed generated Plus Color hello.');this.#peerHello=true;return true;}
   if(kind===READY){if(n!==HEAD||group!==255||!this.#localHello||!this.#peerHello||this.#peerReady)return this.close('Invalid generated waveform readiness.');this.#peerReady=true;this.#activate();return !this.#closed;}
   if(!this.#sendable()||group!==this.#completed)return this.close('Generated waveform group order/readiness refused.');
   if(kind===TRACE){
    if(this.#role!==RECEIVER||!this.#started||n!==HEAD+2||this.#pending)return this.close('Invalid generated receiver trace group.');
    this.#pending=true;this.#slices=0;this.#deadline();
    const groupBytes=bytes.slice(HEAD);if(this.#core.scheduleGroup(group,groupBytes)!==true)return this.close('Native generated GPIO schedule refused.');
    return !this.#closed;
   }
   if(kind===OBSERVED){
    if(this.#role!==HOST||n!==HEAD||!this.#pending||!this.#valid())return this.close('Invalid or expired generated observation receipt.');
    this.#pending=false;this.#clearTimer();this.#completed++;return true;
   }
   return this.close('Unknown generated waveform frame.');
  }catch(e){return this.close(e.message);}
 }
 tickReceiver(){
  if(this.#closed||this.#role!==RECEIVER||!this.#pending||this.#busy)return false;
  if(!this.#valid()||this.#slices>=MAX_SLICES)return this.close('Generated GPIO native slice budget/expiry exceeded.');
  this.#busy=true;try{
   this.#core.tick(20);this.#slices++;
   if(this.#closed)return false;
   const state=this.#core.state();
   if(state==='discard-required')return this.close('Native GPIO waveform missed/failed.');
   if(state==='idle'){
    if(this.#core.observed()!==32)return this.close('Native GPIO edge observation incomplete.');
    const group=this.#completed;this.#pending=false;this.#clearTimer();this.#completed++;
    // This receipt says only that 32 GPIO edges were sampled. It is not
    // native payload acceptance, stock evidence, or a guest-to-guest link.
    this.#frame(OBSERVED,group);
   }else if(state!=='pending')return this.close('Unexpected generated GPIO receiver state.');
   return !this.#closed;
  }catch(e){return this.close(e.message);}finally{this.#busy=false;}
 }
 close(reason='Generated waveform canceled.'){
  if(!this.#closed){this.#closed=true;this.#reason=String(reason);this.#clearTimer();if(this.#role===RECEIVER&&this.#started&&this.#completed<GROUPS.length){try{if(this.#core.state()!=='discard-required'&&this.#core.abort()!==true)this.#reason+=' Discard required.';}catch{this.#reason+=' Discard required.';}}this.#pending=false;try{this.#onClose(this.#reason);}catch{}}
  return false;
 }
 get phase(){return this.#closed?'closed':this.#completed===GROUPS.length?'observed-only':this.#localReady&&this.#peerReady?'both-ready':this.#localHello&&this.#peerHello?'reviewed':'waiting-peer';}
 get pending(){return this.#pending;}get completed(){return this.#completed;}get closed(){return this.#closed;}get reason(){return this.#reason;}
}
