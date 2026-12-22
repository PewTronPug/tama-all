// Private generated native PB3 transmitter -> measured digital PA7 receiver.
// Transport is unidirectional, no analog RF or retail Bump proof.
const MAGIC=0x46524246,VERSION=11,MODEL=14,HEAD=32,CHUNK=512,COUNT=12264,END=956129,PARTS=Math.ceil(COUNT/CHUNK);
const HELLO=1,READY=2,START=3,TRACE=4,ACK=5,RESULT=6,TX=1,RX=2;
const PAYLOAD='2866ef269ee034ea71621a01cd50913a9a83d6c6a0898e44046f1c8ee7489eb6';
const bytesOfHash=hex=>Uint8Array.from(hex.match(/../g),x=>parseInt(x,16));
const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const roomBytes=id=>{if(typeof id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id))throw Error('Generated Friends room must be exact UUID.');return bytesOfHash(id.replaceAll('-',''));};
const size=i=>Math.min(CHUNK,COUNT-i*CHUNK);
export class GeneratedFriendsCarrierSession {
 #core;#role;#room;#send;#onClose;#ttl;
 #closed=false;#reason='';#localHello=false;#remoteHello=false;#localReady=false;#remoteReady=false;#localStart=false;#remoteStart=false;#active=false;
 #checking=false;#activating=false;#busy=false;#leased=false;#timer=null;#wall=0;#mono=0;#pending=false;#part=0;#edges=null;#traceEnd=null;#review=false;#receiving=false;#completed=false;
 constructor({core,role,room,send,onClose=()=>{},ttlMs=60000}){
  if(!['native-tx','native-rx'].includes(role)||core?.stamp!=='SYNTHETIC TEST ONLY'||core.model!=='friends'||core.role!==role||core.profile!=='friends-native-pb3-pa7-measured-v1'||typeof core.ready!=='function'||typeof send!=='function'||typeof onClose!=='function'||!Number.isInteger(ttlMs)||ttlMs<250||ttlMs>60000)throw Error('Exact distinct native Friends role and bounded diagnostic only.');
  this.#core=core;this.#role=role==='native-tx'?TX:RX;this.#room=roomBytes(room);this.#send=send;this.#onClose=onClose;this.#ttl=ttlMs;
 }
 #emit(kind,index=0,count=0,end=0,payload=new Uint8Array()){
  if(this.#closed)throw Error('Generated Friends carrier session closed.');
  const f=new Uint8Array(HEAD+payload.length),d=new DataView(f.buffer);d.setUint32(0,MAGIC);f[4]=VERSION;f[5]=kind;f[6]=MODEL;f[7]=this.#role;f.set(this.#room,8);d.setUint16(24,index);d.setUint16(26,count);d.setUint32(28,end);f.set(payload,HEAD);this.#send(f);
 }
 #ready(required){if(this.#closed||this.#checking)return false;this.#checking=true;try{const yes=this.#core.ready()===true;if(this.#closed)return false;return !yes&&required?this.close('Native Friends readiness lost.'):yes;}catch(e){return this.close(e.message);}finally{this.#checking=false;}}
 #lease(){if(this.#leased||this.#closed)return;this.#leased=true;this.#wall=Date.now();this.#mono=performance.now();const check=()=>{if(!this.#guard()||this.#completed)return;const elapsed=Math.max(Date.now()-this.#wall,performance.now()-this.#mono);this.#timer=setTimeout(check,Math.max(1,this.#ttl-elapsed));};this.#timer=setTimeout(check,this.#ttl);}
 #valid(){if(!this.#leased)return true;const w=Date.now()-this.#wall,m=performance.now()-this.#mono;return Number.isFinite(w)&&Number.isFinite(m)&&w>=0&&m>=0&&w<this.#ttl&&m<this.#ttl;}
 #guard(){if(this.#closed)return false;if(!this.#valid())return this.close('Generated Friends carrier session expired.');return true;}
 #activate(){
  if(this.#closed||this.#active||this.#activating||!this.#localReady||!this.#remoteReady||!this.#localStart||!this.#remoteStart)return;
  this.#activating=true;try{if(!this.#ready(true))return;this.#core.begin();if(this.#closed)return;this.#active=true;}
  catch(e){this.close(e.message);}finally{this.#activating=false;}
 }
 hello(){if(!this.#guard()||this.#localHello)return false;this.#lease();this.#localHello=true;try{this.#emit(HELLO);return !this.#closed;}catch(e){return this.close(e.message);}}
 ready(){if(!this.#guard()||!this.#localHello||!this.#remoteHello||this.#localReady||!this.#ready(false))return false;this.#localReady=true;try{this.#emit(READY);return !this.#closed;}catch(e){return this.close(e.message);}}
 start(){if(!this.#guard()||!this.#localReady||!this.#remoteReady||this.#localStart||!this.#ready(true))return false;this.#localStart=true;try{this.#emit(START);this.#activate();return !this.#closed;}catch(e){return this.close(e.message);}}
 async tickTx(){
  if(!this.#guard()||this.#role!==TX||!this.#active||this.#busy||this.#edges)return false;
  this.#busy=true;try{if(this.#core.tickTx()){const x=await this.#core.takeTrace();if(!this.#guard())return false;if(!(x.edges instanceof Uint32Array)||x.edges.length!==COUNT||x.end!==END)return this.close('Native Friends carrier trace size differs.');this.#edges=x.edges.slice();this.#traceEnd=x.end;}return !this.#closed;}catch(e){return this.close(e.message);}finally{this.#busy=false;}
 }
 sendNext(){
  if(!this.#guard()||this.#role!==TX||!this.#active||!this.#edges||this.#pending||this.#part>=PARTS||this.#busy)return false;
  const n=size(this.#part),data=new Uint8Array(4*n),d=new DataView(data.buffer);for(let i=0;i<n;i++)d.setUint32(i*4,this.#edges[this.#part*CHUNK+i],true);
  this.#pending=true;try{this.#emit(TRACE,this.#part,n,this.#traceEnd,data);return !this.#closed;}catch(e){return this.close(e.message);}
 }
 approveRx(){
  if(!this.#guard()||this.#role!==RX||!this.#review||this.#receiving||this.#completed||this.#busy)return false;
  try{this.#core.approve();if(this.#closed)return false;this.#receiving=true;return true;}catch(e){return this.close(e.message);}
 }
 async tickRx(){
  if(!this.#guard()||this.#role!==RX||!this.#receiving||this.#completed||this.#busy)return false;
  this.#busy=true;try{
   if(this.#core.tickRx()){const r=await this.#core.terminal();if(!this.#guard())return false;if(r.role!=='native-rx'||r.marker!==161||r.measuredCycles!==960101||r.payloadHash!==PAYLOAD)return this.close('Actual generated receiver terminal witness differed.');this.#completed=true;clearTimeout(this.#timer);this.#timer=null;this.#emit(RESULT,PARTS,28,960101,bytesOfHash(PAYLOAD));}
   return !this.#closed;
  }catch(e){return this.close(e.message);}finally{this.#busy=false;}
 }
 async receive(buffer){
  if(!this.#guard())return false;if(this.#busy)return this.close('Concurrent generated carrier frame refused.');
  this.#busy=true;try{
   if(!(buffer instanceof ArrayBuffer)||buffer.byteLength<HEAD||buffer.byteLength>HEAD+4*CHUNK)return this.close('Invalid native Friends frame size.');
   const b=new Uint8Array(buffer),d=new DataView(buffer),kind=b[5],part=d.getUint16(24),n=d.getUint16(26),end=d.getUint32(28),body=b.subarray(HEAD);
   if(d.getUint32(0)!==MAGIC||b[4]!==VERSION||b[6]!==MODEL||b[7]!==3-this.#role||!this.#room.every((v,i)=>v===b[8+i]))return this.close('Wrong Friends diagnostic profile, peer role, room or model.');
   if([HELLO,READY,START].includes(kind)){
    if(part||n||end||body.length)return this.close('Malformed generated Friends control.');
    if(kind===HELLO){if(this.#remoteHello)return this.close('Repeated hello.');this.#lease();this.#remoteHello=true;return true;}
    if(!this.#localHello||!this.#remoteHello)return this.close('Unreviewed Friends peer.');
    if(kind===READY){if(this.#remoteReady)return this.close('Repeated readiness.');this.#remoteReady=true;return true;}
    if(!this.#localReady||!this.#remoteReady||this.#remoteStart||!this.#ready(true))return this.close('Invalid native Friends start vote.');
    this.#remoteStart=true;this.#activate();return !this.#closed;
   }
   if(!this.#active)return this.close('Carrier data before both native readiness votes.');
   if(kind===TRACE){
    if(this.#role!==RX||this.#review||this.#completed||part!==this.#part||part>=PARTS||n!==size(part)||end!==END||body.length!==n*4)return this.close('Generated carrier trace missing, repeated or out of order.');
    if(!this.#edges)this.#edges=new Uint32Array(COUNT);
    let at=part*CHUNK;for(let i=0;i<n;i++){const cycle=d.getUint32(HEAD+i*4,true);if(!cycle||cycle>END||(at>0&&cycle<=this.#edges[at-1]))return this.close('Nonmonotonic measured native carrier edges.');this.#edges[at++]=cycle;}
    this.#part++;
    if(this.#part===PARTS){if(await this.#core.stageTrace(this.#edges,END)!==true||!this.#guard())return this.close('Actual measured trace validation failed.');this.#review=true;}
    this.#emit(ACK,part,n,END);return !this.#closed;
   }
   if(kind===ACK){
    if(this.#role!==TX||!this.#pending||part!==this.#part||n!==size(part)||end!==END||body.length)return this.close('Unexpected generated carrier ack.');
    this.#pending=false;this.#part++;return true;
   }
   if(kind===RESULT){
    if(this.#role!==TX||this.#pending||this.#part!==PARTS||this.#completed||part!==PARTS||n!==28||end!==960101||!eq(body,bytesOfHash(PAYLOAD)))return this.close('Unexpected generated native result advisory.');
    this.#completed=true;clearTimeout(this.#timer);this.#timer=null;return true;
   }
   return this.close('Unknown generated Friends native carrier frame.');
  }catch(e){return this.close(e.message);}finally{this.#busy=false;}
 }
 close(reason='Generated Friends native carrier canceled.'){
  if(!this.#closed){this.#closed=true;this.#reason=String(reason);clearTimeout(this.#timer);this.#timer=null;this.#pending=false;this.#edges?.fill(0);this.#edges=null;if(!this.#completed){try{this.#core.abort();}catch{this.#reason+=' Native discard required.';}}try{this.#onClose(this.#reason);}catch{}}
  return false;
 }
 get phase(){return this.#closed?'closed':this.#completed?'observed-only':this.#review?this.#receiving?'consuming':'awaiting-local-approval':this.#active?'active':this.#localReady&&this.#remoteReady?'both-ready':'waiting-peer';}
 get part(){return this.#part;}get closed(){return this.#closed;}get reason(){return this.#reason;}
}
