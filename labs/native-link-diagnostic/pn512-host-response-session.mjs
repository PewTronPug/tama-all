// Generated native S1C33 CPU PN512 request -> fixed synthetic host response.
// No real RF, retail data, second native NFC guest, or production link.
const MAGIC=0x504e3531,VERSION=7,HEAD=26,HELLO=1,READY=2,REQUEST=3,RESPONSE=4,FINISHED=5;
const GUEST=1,HOST=2,MAX_STEPS=504;
const models=Object.freeze({fouru:Object.freeze({id:4,format:'4UQ1',formatTag:1,traceSha256:'73063f969a38ad645f348427367828e0198067553802508303450de264ebe748'}),fouruplus:Object.freeze({id:5,format:'CCP1',formatTag:2,traceSha256:'b38678d1440dbee564f8a5c4c0d45f424fda76224a656653e2d88a62e0678437'})});
const firmwareSha256='6f131563396f7394fa84862234df0f926036e24dd847226326faa7cf2a1ac7a8';
const requests=Object.freeze([Object.freeze([0x31,0x52,0xa7,0x00]),Object.freeze([0x82,0x44,0xfe,0x65])]);
const responses=Object.freeze([Object.freeze([0x16,0x35,0x98,0x22,0x01,0x61,0x90,0xfd,0x45,0xc3,0x73,0x84]),Object.freeze([0xd1,0x8c,0xf2,0x0e,0x57,0x9a,0x68,0x7b,0xc0,0x17,0x69,0x2f])]);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const roomBytes=id=>{if(typeof id!=='string'||!uuid.test(id))throw Error('Generated PN512 diagnostic room required.');return Uint8Array.from(id.replaceAll('-','').match(/../g),s=>parseInt(s,16));};
const byteLength=Object.getOwnPropertyDescriptor(ArrayBuffer.prototype,'byteLength').get;
const exact=(bytes,wanted)=>bytes instanceof Uint8Array&&bytes.length===wanted.length&&wanted.every((v,i)=>bytes[i]===v);
export class GeneratedPn512HostResponseSession{
 #role;#model;#room;#core;#send;#onClose;#ttl;#closed=false;#reason='';#localHello=false;#peerHello=false;#localReady=false;#peerReady=false;#started=false;
 #turn=0;#pending=false;#steps=0;#quiet=null;#finished=false;#busy=false;#wall=0;#mono=0;#timer=null;
 constructor({role,model,room,core=null,send,onClose=()=>{},ttlMs=10000}){
  if(!['native-guest','host-synthetic'].includes(role)||!Object.hasOwn(models,model)||typeof send!=='function'||typeof onClose!=='function'||!Number.isInteger(ttlMs)||ttlMs<250||ttlMs>60000)throw Error('Bounded separate generated 4U / 4U+ profiles required.');
  const profile=models[model];
  if(role==='host-synthetic'?core!==null:core?.stamp!=='SYNTHETIC TEST ONLY'||core?.model!==model||core?.format!==profile.format||core?.profile!=='generated-pn512-cpu-two-turn-v1'||core.firmwareSha256!==firmwareSha256||core.traceSha256!==profile.traceSha256||typeof core.start!=='function')throw Error('Exact separate generated PN512 guest and checkpoint format required; host is not a native NFC peer.');
  this.#role=role==='native-guest'?GUEST:HOST;this.#model=profile;this.#room=roomBytes(room);this.#core=core;this.#send=send;this.#onClose=onClose;this.#ttl=ttlMs;
 }
 #frame(kind,turn=0,bytes=new Uint8Array()){
  if(this.#closed)throw Error('Generated PN512 response session closed.');
  const frame=new Uint8Array(HEAD+bytes.length),d=new DataView(frame.buffer);d.setUint32(0,MAGIC);frame[4]=VERSION;frame[5]=kind;frame[6]=this.#model.id;frame[7]=this.#role;frame[8]=this.#model.formatTag;frame.set(this.#room,9);frame[25]=turn;frame.set(bytes,HEAD);this.#send(frame);
 }
 #clearTimer(){clearTimeout(this.#timer);this.#timer=null;}
 #deadline(){
  this.#wall=Date.now();this.#mono=performance.now();
  const check=()=>{if(this.#pending&&!this.#closed){if(!this.#valid())this.close('Generated PN512 request expired.');else this.#timer=setTimeout(check,Math.max(1,this.#ttl-Math.max(Date.now()-this.#wall,performance.now()-this.#mono)));}};
  this.#clearTimer();this.#timer=setTimeout(check,this.#ttl);
 }
 #valid(){const w=Date.now()-this.#wall,m=performance.now()-this.#mono;return Number.isFinite(w)&&Number.isFinite(m)&&w>=0&&m>=0&&w<this.#ttl&&m<this.#ttl;}
 #ready(){return !this.#closed&&this.#localReady&&this.#peerReady;}
 #activate(){if(this.#role===GUEST&&this.#ready()&&!this.#started){this.#core.start();this.#started=true;}}
 start(){if(this.#closed||this.#localHello)return false;this.#localHello=true;try{this.#frame(HELLO);return !this.#closed;}catch(e){return this.close(e.message);}}
 ready(){if(this.#closed||!this.#localHello||!this.#peerHello||this.#localReady)return false;this.#localReady=true;try{this.#frame(READY);this.#activate();return !this.#closed;}catch(e){return this.close(e.message);}}
 respond(){
  if(this.#role!==HOST||!this.#ready()||!this.#pending||this.#turn>=responses.length)return false;
  if(!this.#valid())return this.close('Generated PN512 host response expired.');
  const turn=this.#turn;this.#pending=false;this.#clearTimer();this.#turn++;
  try{this.#frame(RESPONSE,turn+1,Uint8Array.from(responses[turn]));return !this.#closed;}catch(e){return this.close(e.message);}
 }
 receive(buffer){
  if(this.#closed)return false;
  try{
   if(!(buffer instanceof ArrayBuffer))return this.close('Invalid generated PN512 frame.');
   const n=byteLength.call(buffer);if(n!==HEAD&&n!==HEAD+4&&n!==HEAD+12)return this.close('Invalid generated PN512 frame length.');
   const bytes=new Uint8Array(buffer),d=new DataView(buffer),kind=bytes[5],turn=bytes[25];
   if(d.getUint32(0)!==MAGIC||bytes[4]!==VERSION||bytes[6]!==this.#model.id||bytes[7]!==3-this.#role||bytes[8]!==this.#model.formatTag||!this.#room.every((v,i)=>v===bytes[9+i]))return this.close('Wrong generated PN512 model, format, role or timing profile.');
   if(kind===HELLO){if(n!==HEAD||turn!==0||this.#peerHello)return this.close('Malformed generated PN512 hello.');this.#peerHello=true;return true;}
   if(kind===READY){if(n!==HEAD||turn!==0||!this.#localHello||!this.#peerHello||this.#peerReady)return this.close('Invalid generated PN512 readiness.');this.#peerReady=true;this.#activate();return !this.#closed;}
   if(!this.#ready()||this.#finished)return this.close('Generated PN512 request before readiness or after finish.');
   if(kind===FINISHED){
    if(this.#role!==HOST||n!==HEAD||turn!==2||this.#pending||this.#turn!==2)return this.close('Invalid generated PN512 transport-finished receipt.');
    this.#finished=true;return true;
   }
   if(turn!==this.#turn+1||turn>2)return this.close('Generated PN512 turn order refused.');
   if(kind===REQUEST){
    if(this.#role!==HOST||n!==HEAD+4||this.#pending||!exact(bytes.subarray(HEAD),requests[this.#turn]))return this.close('Unexpected generated native PN512 request.');
    this.#pending=true;this.#deadline();return true;
   }
   if(kind===RESPONSE){
    if(this.#role!==GUEST||n!==HEAD+12||!this.#pending||!this.#valid())return this.close('Invalid or expired generated PN512 host response.');
    // The reviewed native fixture itself accepts only fixed generated response
    // or its designated negative-test variant; it appends actual native CRC.
    const data=bytes.slice(HEAD);if(this.#core.offer(turn,data)!==true)return this.close('Generated native PN512 response refused.');
    this.#pending=false;this.#clearTimer();this.#turn++;return !this.#closed;
   }
   return this.close('Unknown generated PN512 frame.');
  }catch(e){return this.close(e.message);}
 }
 tickGuest(){
  if(this.#closed||this.#role!==GUEST||!this.#ready()||!this.#started||this.#pending||this.#finished||this.#busy)return false;
  if(this.#steps>=MAX_STEPS)return this.close('Generated PN512 bounded native tick budget exceeded.');
  this.#busy=true;try{
   this.#core.tick(20);this.#steps++;if(this.#closed)return false;
   if(this.#core.state()==='discard-required')return this.close('Generated native PN512 receive failed.');
   const tx=this.#core.take();
   if(tx){
    if(this.#quiet!==null||tx.turn!==this.#turn+1||this.#turn>=requests.length||!exact(tx.bytes,requests[this.#turn]))return this.close('Native CPU produced unexpected PN512 request.');
    this.#pending=true;this.#deadline();this.#frame(REQUEST,tx.turn,tx.bytes);return !this.#closed;
   }
   const c=this.#core.consumption();
   if(this.#quiet!==null){
    if(--this.#quiet===0){
     if(this.#turn!==2||c.completedTurns!==2||c.receiveBytes!==28||this.#core.finish()!==true)return this.close('Generated PN512 terminal transport not quiet.');
     this.#finished=true;
     // This confirms transport quiet only, never native menu/stock acceptance.
     this.#frame(FINISHED,2);
    }
   }else if(c.completedTurns===2&&c.receiveBytes===28){if(this.#turn!==2)return this.close('Unexpected PN512 native completion.');this.#quiet=4;}
   return !this.#closed;
  }catch(e){return this.close(e.message);}finally{this.#busy=false;}
 }
 close(reason='Generated PN512 exchange canceled.'){
  if(!this.#closed){this.#closed=true;this.#reason=String(reason);this.#clearTimer();if(this.#role===GUEST&&this.#started&&!this.#finished){try{if(this.#core.state()!=='discard-required'&&this.#core.abort()!==true)this.#reason+=' Discard required.';}catch{this.#reason+=' Discard required.';}}this.#pending=false;try{this.#onClose(this.#reason);}catch{}}
  return false;
 }
 get phase(){return this.#closed?'closed':this.#finished?'transport-only':this.#pending?'awaiting-host':this.#ready()?'active':this.#localHello&&this.#peerHello?'reviewed':'waiting-peer';}
 get pending(){return this.#pending;}get turn(){return this.#turn;}get steps(){return this.#steps;}get closed(){return this.#closed;}get reason(){return this.#reason;}
}
