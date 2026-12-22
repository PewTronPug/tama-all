// Generated signed native CPU -> separate generated phone state machine.
// Model-specific mode6; not physical NFC, native toy peer, or stock DLC.
const profiles=Object.freeze({fouru:{format:'4UQ1',slot:0x5b0000},fouruplus:{format:'CCP1',slot:0x5c0000}});
const PAYLOAD='ac719499ce0478fd0b3c3ad1f9fc2603caa3bbbc654f80d432c212057bf1f832';
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const ownKeys=(x,keys)=>plain(x)&&Object.keys(x).sort().join(',')===keys.split(',').sort().join(',');
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const byteArray=(x,max)=>Array.isArray(x)&&x.length>0&&x.length<=max&&x.every(v=>int(v,0,255));
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const HEADER='v,kind,model,format,role,room';
export class GeneratedNfcDepNorSession {
 #core;#model;#format;#role;#room;#send;#onClose;#ttl;
 #closed=false;#reason='';#localHello=false;#remoteHello=false;#localReady=false;#remoteReady=false;#localStart=false;#remoteStart=false;#active=false;#leased=false;#timer=null;#wall=0;#mono=0;#checking=false;#activating=false;#busy=false;
 #turn=0;#pending=null;#wait=null;#review=null;#program=false;#programTicks=0;#result=false;
 constructor({core,model,role,room,send,onClose=()=>{},ttlMs=60000}){
  if(!Object.hasOwn(profiles,model)||!['native-guest','generated-phone'].includes(role)||typeof room!=='string'||!uuid.test(room)||core?.stamp!=='SYNTHETIC TEST ONLY'||core.model!==model||core.role!==role||core.format!==profiles[model].format||core.profile!=='native-pn512-dep-nor-v1'||typeof core.ready!=='function'||typeof send!=='function'||typeof onClose!=='function'||!int(ttlMs,250,60000))throw Error('Exact distinct generated mode6 model/role only.');
  this.#core=core;this.#model=model;this.#format=profiles[model].format;this.#role=role;this.#room=room;this.#send=send;this.#onClose=onClose;this.#ttl=ttlMs;
 }
 #emit(kind,body={}){if(this.#closed)throw Error('Generated mode6 session closed.');this.#send(JSON.stringify({v:12,kind,model:this.#model,format:this.#format,role:this.#role,room:this.#room,...body}));}
 #lease(){if(this.#leased||this.#closed)return;this.#leased=true;this.#wall=Date.now();this.#mono=performance.now();const check=()=>{if(!this.#guard()||this.#result)return;const elapsed=Math.max(Date.now()-this.#wall,performance.now()-this.#mono);this.#timer=setTimeout(check,Math.max(1,this.#ttl-elapsed));};this.#timer=setTimeout(check,this.#ttl);}
 #guard(){if(this.#closed)return false;if(!this.#leased)return true;const w=Date.now()-this.#wall,m=performance.now()-this.#mono;if(!Number.isFinite(w)||!Number.isFinite(m)||w<0||m<0||w>=this.#ttl||m>=this.#ttl)return this.close('Generated mode6 session expired.');return true;}
 #ready(required){if(this.#closed||this.#checking)return false;this.#checking=true;try{const yes=this.#core.ready()===true;if(this.#closed)return false;return yes||(!required?false:this.close('Current native readiness lost.'));}catch(e){return this.close(e.message);}finally{this.#checking=false;}}
 #activate(){if(this.#closed||this.#active||this.#activating||!this.#localReady||!this.#remoteReady||!this.#localStart||!this.#remoteStart)return;
  this.#activating=true;try{if(!this.#ready(true))return;this.#core.begin();if(!this.#closed)this.#active=true;}catch(e){this.close(e.message);}finally{this.#activating=false;}
 }
 hello(){if(!this.#guard()||this.#localHello)return false;this.#lease();this.#localHello=true;try{this.#emit('hello');return !this.#closed;}catch(e){return this.close(e.message);}}
 ready(){if(!this.#guard()||!this.#localHello||!this.#remoteHello||this.#localReady||!this.#ready(false))return false;this.#localReady=true;try{this.#emit('ready');return !this.#closed;}catch(e){return this.close(e.message);}}
 start(){if(!this.#guard()||!this.#localReady||!this.#remoteReady||this.#localStart||!this.#ready(true))return false;this.#localStart=true;try{this.#emit('start');this.#activate();return !this.#closed;}catch(e){return this.close(e.message);}}
 #reviewOrEvent(event){
  if(!event)return true;
  if(event.kind==='review'){if(this.#turn!==9||this.#pending||this.#wait||(!event.witness.valid&&!event.witness.reject))return this.close('Native validation before complete trace.');this.#review=event.witness;return true;}
  if(event.kind==='request'){
   if(this.#pending||event.turn!==this.#turn+1||!int(event.cycle,600,10000000)||!(event.bytes instanceof Uint8Array)||!byteArray([...event.bytes],64))return this.close('Unexpected native request.');
   this.#turn=event.turn;this.#pending={turn:event.turn,cycle:event.cycle};this.#wait='plan';this.#emit('request',{turn:event.turn,cycle:event.cycle,bytes:[...event.bytes]});return true;
  }
  if(event.kind==='due'){
   if(!this.#pending||event.turn!==this.#turn||event.cycle!==this.#pending.cycle+9000)return this.close('Actual native delivery cycle differed.');
   this.#wait='delivery';this.#emit('due',{turn:event.turn,cycle:event.cycle});return true;
  }
  return this.close('Unknown actual native event.');
 }
 tickGuest(){if(!this.#guard()||this.#role!=='native-guest'||!this.#active||this.#busy||this.#wait||this.#review||this.#result)return false;this.#busy=true;
  try{return this.#reviewOrEvent(this.#core.tickGuest())&&!this.#closed;}catch(e){return this.close(e.message);}finally{this.#busy=false;}}
 respond(){if(!this.#guard()||this.#role!=='generated-phone'||!this.#active||!this.#pending||this.#wait!=='respond'||this.#busy)return false;
  try{const p=this.#pending;this.#wait='due';this.#emit('plan',{turn:p.turn,cycle:p.cycle,delay:p.plan.delay,crc:p.plan.crc,bytes:[...p.plan.bytes]});return !this.#closed;}catch(e){return this.close(e.message);}}
 deliver(){if(!this.#guard()||this.#role!=='generated-phone'||this.#wait!=='deliver'||!this.#pending||this.#busy)return false;
  try{const p=this.#pending,result=this.#core.due(p.turn,p.due);if(!result||result.finished!==(p.turn===9))return this.close('Generated phone native delivery state refused.');this.#pending=null;this.#wait=null;this.#emit('delivery',{turn:p.turn,cycle:p.due,finished:result.finished});return !this.#closed;}catch(e){return this.close(e.message);}}
 approve(){if(!this.#guard()||this.#role!=='native-guest'||!this.#review?.valid||this.#program||this.#result||this.#busy)return false;try{this.#core.approve();if(this.#closed)return false;this.#program=true;return true;}catch(e){return this.close(e.message);}}
 async tickProgram(us=20){
  if(!this.#guard()||this.#role!=='native-guest'||!this.#program||this.#result||this.#busy)return false;if(this.#programTicks++>=1500)return this.close('Bounded native NOR budget exhausted.');this.#busy=true;
  try{const step=this.#core.tickProgram(us);if(step.done){const r=await this.#core.terminal();if(!this.#guard())return false;if(r.model!==this.#model||r.format!==this.#format||r.sha256!==PAYLOAD||r.bytes!==300||r.pc!==4180||r.cycles!=='626409'||r.overlay!==profiles[this.#model].slot||r.stockVerified!==false||r.unlocks!==false)return this.close('Actual generated native result mismatch.');
   this.#result=true;clearTimeout(this.#timer);this.#timer=null;this.#emit('result',{bytes:r.bytes,sha256:r.sha256,pc:r.pc,cycles:r.cycles,overlay:r.overlay,stockVerified:false,unlocks:false});}
   return step;
  }catch(e){return this.close(e.message);}finally{this.#busy=false;}
 }
 receive(raw){
  if(!this.#guard())return false;if(this.#busy)return this.close('Concurrent generated PN512 frame.');
  this.#busy=true;try{
   if(typeof raw!=='string'||raw.length>2048)return this.close('Invalid generated mode6 frame size.');
   const m=JSON.parse(raw);if(JSON.stringify(m)!==raw||!plain(m)||m.v!==12||m.model!==this.#model||m.format!==this.#format||m.role!== (this.#role==='native-guest'?'generated-phone':'native-guest')||m.room!==this.#room)return this.close('Wrong generated mode6 model/format/role/room.');
   const k=m.kind;
   if(['hello','ready','start'].includes(k)){
    if(!ownKeys(m,HEADER))return this.close('Malformed generated control.');if(k==='hello'){if(this.#remoteHello)return this.close('Repeated hello.');this.#lease();this.#remoteHello=true;return true;}
    if(!this.#localHello||!this.#remoteHello)return this.close('Unreviewed peer.');
    if(k==='ready'){if(this.#remoteReady)return this.close('Repeated readiness.');this.#remoteReady=true;return true;}
    if(!this.#localReady||!this.#remoteReady||this.#remoteStart||!this.#ready(true))return this.close('Invalid generated native start vote.');this.#remoteStart=true;this.#activate();return !this.#closed;
   }
   if(!this.#active||this.#result)return this.close('Data before both ready or after result.');
   if(k==='request'){
    if(this.#role!=='generated-phone'||!ownKeys(m,HEADER+',turn,cycle,bytes')||this.#pending||this.#wait||m.turn!==this.#turn+1||!int(m.turn,1,9)||!int(m.cycle,600,9990000)||!byteArray(m.bytes,64))return this.close('Invalid actual native request.');
    const plan=this.#core.request(m.turn,Uint8Array.from(m.bytes),m.cycle);if(!plan||!(plan.bytes instanceof Uint8Array)||plan.delay!==9000)return this.close('Generated native phone state machine rejected request.');this.#turn=m.turn;this.#pending={turn:m.turn,cycle:m.cycle,plan};this.#wait='respond';return true;
   }
   if(k==='plan'){
    if(this.#role!=='native-guest'||!ownKeys(m,HEADER+',turn,cycle,delay,crc,bytes')||this.#wait!=='plan'||!this.#pending||m.turn!==this.#turn||m.cycle!==this.#pending.cycle||m.delay!==9000||typeof m.crc!=='boolean'||!byteArray(m.bytes,272)||!this.#core.offerPlan(m.turn,m.cycle,Uint8Array.from(m.bytes),m.crc,m.delay))return this.close('Native mode6 plan/profile/length refused.');
    this.#wait=null;return true;
   }
   if(k==='due'){
    if(this.#role!=='generated-phone'||!ownKeys(m,HEADER+',turn,cycle')||this.#wait!=='due'||!this.#pending||m.turn!==this.#turn||m.cycle!==this.#pending.cycle+9000)return this.close('Native phone delivery clock out of order.');
    this.#pending.due=m.cycle;this.#wait='deliver';return true;
   }
   if(k==='delivery'){
    if(this.#role!=='native-guest'||!ownKeys(m,HEADER+',turn,cycle,finished')||this.#wait!=='delivery'||!this.#pending||m.turn!==this.#turn||m.cycle!==this.#pending.cycle+9000||m.finished!==(m.turn===9))return this.close('Native delivery acknowledgment out of order.');
    const result=this.#core.acknowledgeDue(m.turn,m.cycle,m.finished);if(!result)return this.close('Actual native due acknowledgment refused.');this.#pending=null;this.#wait=null;return result===true||this.#reviewOrEvent(result);
   }
   if(k==='result'){
    if(this.#role!=='generated-phone'||this.#pending||this.#wait||this.#turn!==9||!ownKeys(m,HEADER+',bytes,sha256,pc,cycles,overlay,stockVerified,unlocks')||m.bytes!==300||m.sha256!==PAYLOAD||m.pc!==4180||m.cycles!=='626409'||m.overlay!==profiles[this.#model].slot||m.stockVerified!==false||m.unlocks!==false)return this.close('Generated native result advisory mismatch.');
    this.#result=true;clearTimeout(this.#timer);this.#timer=null;return true;
   }
   return this.close('Unknown generated mode6 frame.');
  }catch(e){return this.close(e.message);}finally{this.#busy=false;}
 }
 close(reason='Generated mode6 canceled.'){if(!this.#closed){this.#closed=true;this.#reason=String(reason);clearTimeout(this.#timer);this.#timer=null;this.#pending=null;this.#wait=null;if(!this.#result){try{this.#core.abort();}catch{this.#reason+=' Native discard required.';}}try{this.#onClose(this.#reason);}catch{}}return false;}
 get phase(){return this.#closed?'closed':this.#result?'observed-only':this.#review?(this.#review.reject?'native-rejected':this.#program?'native-programming':'awaiting-local-B'):this.#active?'active':this.#localReady&&this.#remoteReady?'both-ready':'waiting-peer';}
 get wait(){return this.#wait;}get turn(){return this.#turn;}get reason(){return this.#reason;}get closed(){return this.#closed;}
}
