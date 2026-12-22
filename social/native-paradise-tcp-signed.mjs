// Private generated-only TCP diagnostic (v13). Transport is signed browser
// DataChannel; remote endpoint is a generated host, not a second retail toy.
import {generatedTcpCommand as cmd,generatedTcpChunk as chunk,syntheticLabData,DEMO_SESSION} from '/qa/paradise-tcp-reference.mjs';
const ascii=x=>new TextEncoder().encode(x+'\r\n');
const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
export async function plan(profile,fault){
 const list=[],send=b=>list.push({kind:'input',bytes:[...b]}),receive=b=>list.push({kind:'output',bytes:[...b]});
 const ack=()=>receive(ascii('ACK')),packet=async (n,t,p,extra={})=>send(await chunk({nonce:n,type:t,payload:p,...extra}));
 if(profile==='lab'){
  send(cmd(2));ack();await packet(0x90123456,0x13,Uint8Array.of(0x67,0x89));ack();send(cmd(36));ack();
  const data=syntheticLabData();
  if(fault==='cancel-partial'){send((await chunk({nonce:0x10293847,type:3,payload:data})).slice(0,20));list.push({kind:'review'});return list;}
  if(fault==='crc-retry'){await packet(0x10293847,3,data,{crcFlip:true});receive(ascii('NAK'));}
  if(fault==='sequence-retry'){await packet(0x10293847,3,data,{index:1});receive(ascii('ENQ 0'));}
  if(fault==='session-retry'){await packet(0x10293847,3,data,{session:DEMO_SESSION+1});receive(ascii('NAK'));}
  await packet(0x10293847,3,data);ack();list.push({kind:'review'});return list;
 }
 if(profile!=='gift')throw Error('Wrong generated TCP profile.');
 const caps=Uint8Array.of(2,0,0,0),item=Uint8Array.of(123,0);
 send(cmd(2));ack();await packet(0xab123456,0x12,Uint8Array.of(0x12,0x34));ack();
 send(cmd(4));ack();
 if(fault==='session-retry'){await packet(0xab123457,2,caps,{session:DEMO_SESSION+1});receive(ascii('NAK'));}
 await packet(0xab123457,2,caps);ack();receive(cmd(4));send(ascii('ACK'));receive(await chunk({nonce:0x10293848,type:2,payload:caps}));send(ascii('ACK'));
 send(cmd(2));ack();await packet(0xab123458,2,item);ack();
 if(fault==='wrong-echo'){send(ascii('ECHO BAD'));list.push({kind:'review'});return list;}
 send(ascii('ECHO REQ'));receive(ascii('ECHO REP'));list.push({kind:'review'});if(fault==='cancel-before-b')return list;receive(cmd(2));send(ascii('ACK'));receive(await chunk({nonce:0x10293849,type:2,payload:Uint8Array.of(0xc8,1)}));send(ascii('ACK'));return list;
}
export class GeneratedParadiseTcpPeer{
 #role;#profile;#room;#send;#plan;#fault;#onClose;#step=0;#pending=null;#waiting=null;#closed=false;#result=false;#ready=false;#remoteReady=false;#start=false;#remoteStart=false;#timer;#wall=0;#mono=0;#ttl;#leased=false;
 constructor({role,profile,room,send,plan,fault,onClose=()=>{},ttlMs=60000}){
  if(!['host','native'].includes(role)||!['lab','gift'].includes(profile)||typeof send!=='function'||typeof onClose!=='function'||!Number.isSafeInteger(ttlMs)||ttlMs<250||ttlMs>60000||!({'lab':['none','crc-retry','sequence-retry','session-retry','cancel-partial','cancel-reviewed'],'gift':['none','session-retry','wrong-echo','cancel-before-b']}[profile]??[]).includes(fault)||!Array.isArray(plan)||plan.length>40||typeof room!=='string'||!/^[0-9a-f-]{36}$/.test(room))throw Error('Generated TCP fixed profile only');
  this.#role=role;this.#profile=profile;this.#room=room;this.#send=send;this.#plan=structuredClone(plan);this.#fault=fault;this.#onClose=onClose;this.#ttl=ttlMs;
 }
 #lease(){if(this.#leased)return;this.#leased=true;this.#wall=Date.now();this.#mono=performance.now();this.#timer=setTimeout(()=>this.close('expired'),this.#ttl);}
 #guard(){if(this.#closed)throw Error('Generated TCP closed');if(!this.#leased)return;const w=Date.now()-this.#wall,m=performance.now()-this.#mono;if(w<0||m<0||w>=this.#ttl||m>=this.#ttl){this.close('expired');throw Error('Generated TCP expired');}}
 #emit(kind,body={}){this.#guard();this.#send(JSON.stringify({v:13,profile:this.#profile,room:this.#room,role:this.#role,fault:this.#fault,kind,...body}));}
 get active(){return !this.#closed&&this.#start&&this.#remoteStart;}
 get readyBoth(){return !this.#closed&&this.#ready&&this.#remoteReady;}
 get stage(){return this.#step;}
 get pending(){return this.#pending!==null;}
 get closed(){return this.#closed;}
 get observed(){return this.#result;}
 get complete(){return this.#step===this.#plan.length&&!this.#pending&&!this.#waiting;}
 ready(){this.#guard();if(this.#ready)throw Error('Repeated ready');this.#lease();this.#ready=true;this.#emit('ready');}
 start(){this.#guard();if(!this.readyBoth||this.#start)throw Error('Start requires both ready');this.#start=true;this.#emit('start');}
 #native(kind,bytes,cycle){
  this.#guard();if(this.#role!=='native'||!this.active||this.#pending||this.#waiting||this.#plan[this.#step]?.kind!==kind||!Number.isSafeInteger(cycle)||cycle<0||cycle>10000000)throw Error('Unexpected actual native boundary');
  if(kind==='output'&&!eq(bytes,this.#plan[this.#step].bytes))throw Error('Actual native UART mismatch');
  const promise=new Promise((resolve,reject)=>this.#waiting={resolve,reject,kind,cycle});
  this.#emit(kind,{step:this.#step,cycle,...(kind==='output'?{bytes:[...bytes]}:{})});return promise;
 }
 async input(expected,cycle){const b=await this.#native('input',null,cycle);if(!eq(b,expected))throw Error('Remote generated UART script differs');return Uint8Array.from(b);}
 output(actual,cycle){return this.#native('output',actual,cycle);}
 review(cycle){return this.#native('review',null,cycle);}
 respond(){this.#guard();if(this.#role!=='host'||!this.#pending)throw Error('No reviewed generated host turn');const p=this.#pending,k=this.#plan[this.#step];this.#pending=null;this.#step++;this.#emit('response',{step:this.#step-1,cycle:p.cycle,...(k.kind==='input'?{bytes:k.bytes}:{})});}
 #receipt(receipt){
  const positive=['none','crc-retry','sequence-retry','session-retry'].includes(this.#fault);
  if(!receipt||receipt.stamp!=='SYNTHETIC TEST ONLY'||receipt.model!=='paradise'||receipt.fault!==this.#fault||receipt.rollbackExact!==true||receipt.stockVerified!==false||receipt.unlocks!==false)throw Error('Generated native receipt refused');
  if(!positive){if(receipt.flashUnchanged!==true)throw Error('Generated cancel changed flash');return {status:'canceled-or-refused',cycles:null,pc:null,nativeBytes:0};}
  if(receipt.displacedRetained!==true||typeof receipt.terminalCycles!=='string'||!/^\d{1,8}$/.test(receipt.terminalCycles)||!Number.isInteger(receipt.terminalPC))throw Error('Generated exact restore witness missing');
  if(this.#profile==='lab'){
   if(receipt.actualNativeValidated!==true||receipt.actualNativeCrc16!==3189||receipt.nativeProgrammedBytes!==36||receipt.zeroFlashBeforeB!==true||receipt.nativeReadbackSha256!=='17ecd9ded177883157661bedf68e4dfc94ec5967a0606a3c42320c0d6cd2dc2e')throw Error('Generated Lab terminal receipt refused');
   return {status:'native-scratch-observed',cycles:receipt.terminalCycles,pc:receipt.terminalPC,nativeBytes:36};
  }
  if(receipt.actualNativeSha256BothDirections!==true||receipt.actualGuestTxBytes!==(this.#fault==='session-retry'?97:92)||receipt.peerItemDiagnostic!==123||receipt.localItemDiagnostic!==456||receipt.flashUnchanged!==true)throw Error('Generated Gift terminal receipt refused');
  return {status:'native-negotiation-observed',cycles:receipt.terminalCycles,pc:receipt.terminalPC,nativeBytes:receipt.actualGuestTxBytes};
 }
 result(receipt){this.#guard();if(this.#role!=='native'||!this.active||!this.complete||this.#result)throw Error('Generated receipt outside completed transcript');const proof=this.#receipt(receipt);this.#result=true;clearTimeout(this.#timer);this.#emit('result',{...proof,stockVerified:false,unlocks:false});}
 receive(raw){try{
  this.#guard();if(typeof raw!=='string'||raw.length>2048)throw Error('Generated TCP frame size');const m=JSON.parse(raw);if(JSON.stringify(m)!==raw||m.v!==13||m.profile!==this.#profile||m.room!==this.#room||m.fault!==this.#fault||m.role!==(this.#role==='host'?'native':'host'))throw Error('Wrong signed TCP profile/room/role');
  const keys=(...k)=>Object.keys(m).sort().join(',')===['v','profile','room','role','fault','kind',...k].sort().join(',');
  if(m.kind==='ready'){if(!keys()||this.#remoteReady)throw Error('Repeated or malformed ready');this.#lease();this.#remoteReady=true;return;}
  if(m.kind==='start'){if(!keys()||!this.readyBoth||this.#remoteStart)throw Error('Invalid start');this.#remoteStart=true;return;}
  if(m.kind==='result'){
   const positive=['none','crc-retry','sequence-retry','session-retry'].includes(this.#fault);
   if(!this.active||this.#role!=='host'||!this.complete||this.#result||!keys('status','cycles','pc','nativeBytes','stockVerified','unlocks')||m.stockVerified!==false||m.unlocks!==false)throw Error('Generated terminal advisory out of order');
   const cycleTable=this.#profile==='lab'?{none:'148816','crc-retry':'201633','sequence-retry':'201624','session-retry':'201622'}:{none:'312019','session-retry':'340821'};
   if(positive){if(m.status!==(this.#profile==='lab'?'native-scratch-observed':'native-negotiation-observed')||m.nativeBytes!==(this.#profile==='lab'?36:this.#fault==='session-retry'?97:92)||m.pc!==(this.#profile==='lab'?236:488)||typeof m.cycles!=='string'||!/^\d{1,8}$/.test(m.cycles)||(cycleTable[this.#fault]&&m.cycles!==cycleTable[this.#fault]))throw Error('Generated terminal advisory mismatch');}
   else if(m.status!=='canceled-or-refused'||m.nativeBytes!==0||m.pc!==null||m.cycles!==null)throw Error('Generated cancellation advisory mismatch');
   this.#result=true;clearTimeout(this.#timer);return;
  }
  if(!this.active||m.step!==this.#step||!Number.isSafeInteger(m.cycle)||m.cycle<0||m.cycle>10000000)throw Error('TCP order/clock invalid');
  if(this.#role==='host'){
   const k=this.#plan[this.#step];if(this.#pending||!k||m.kind!==k.kind||!keys('step','cycle',...(k.kind==='output'?['bytes']:[]))||(k.kind==='output'&&(!Array.isArray(m.bytes)||!eq(m.bytes,k.bytes))))throw Error('Actual native transcript mismatch');
   this.#pending=m;return;
  }
  const w=this.#waiting,k=this.#plan[this.#step];if(!w||m.kind!=='response'||m.cycle!==w.cycle||!keys('step','cycle',...(k.kind==='input'?['bytes']:[]))||(k.kind==='input'&&(!Array.isArray(m.bytes)||!eq(m.bytes,k.bytes))))throw Error('Generated host response mismatch');
  this.#waiting=null;this.#step++;w.resolve(m.bytes);
 }catch(e){this.close(e.message);throw e;}}
 close(reason='explicit cancellation'){if(this.#closed)return;this.#closed=true;clearTimeout(this.#timer);this.#pending=null;const w=this.#waiting;this.#waiting=null;w?.reject(Error(reason));try{this.#onClose(reason);}catch{}}
}
