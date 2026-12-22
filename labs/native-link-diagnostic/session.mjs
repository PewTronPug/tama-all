// GENERATED NATIVE PERIPHERAL DIAGNOSTIC ONLY. No live save, guest firmware,
// identity service, stock transfer or production app imports.
import {NetWire} from '../paradise-browser-link/net-wire.mjs';
const models=Object.freeze({paradise:1,mylab:2,fouru:4,fouruplus:5,id:6,pluscolor:7,ps:13,idl:12,on:18}),MAGIC=0x54414d41,VERSION=1,HEADER=24,LIMIT=4104;
const HELLO=1,READY=2,SLICE=3,NATIVE_START=4;
function roomBytes(id){
 if(typeof id!=='string'||!(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/).test(id))throw Error('Use one reviewed diagnostic room UUID.');
 return Uint8Array.from(id.replaceAll('-','').match(/../g),x=>parseInt(x,16));
}
export class GeneratedNativeWireSession {
 #core;#send;#onClose;#model;#peerModel;#role;#room;#version;#wire=null;#nativeStart=null;#nativeReady=null;#checkingNativeReady=false;#localStart=false;#remoteStart=false;#nativeActive=false;#startingNative=false;
 #localHello=false;#remoteHello=false;#localReady=false;#remoteReady=false;#attaching=false;#closed=false;#reason='';
 constructor({core,send,model,peerModel=model,allowLabPair=false,role,room,profile="default-1000us",onClose=()=>{}}){
  const approvedPair=allowLabPair===true&&(role==='offer'&&model==='mylab'&&peerModel==='paradise'||role==='answer'&&model==='paradise'&&peerModel==='mylab');
  if(!Object.hasOwn(models,model)||!Object.hasOwn(models,peerModel)||model!==peerModel&&!approvedPair||!['offer','answer'].includes(role)||typeof send!=='function'||typeof onClose!=='function')throw Error('Generated diagnostic requires same reviewed model or explicit directional My Lab to Paradise fixture pair and opposite roles.');
  if(!['default-1000us','paradise-packet-50us','color-ir-packet-20us','color-ir-initialized-20us','original-id-packet-512cycles','paradise-gpio-ready-50us','color-ir-nor-20us'].includes(profile)||
     profile==='paradise-packet-50us'&&(model!=='paradise'||peerModel!==model||allowLabPair||core?.stamp!=='SYNTHETIC TEST ONLY')||
     ['color-ir-packet-20us','color-ir-initialized-20us'].includes(profile)&&(!['ps','idl'].includes(model)||peerModel!==model||allowLabPair||core?.stamp!=='SYNTHETIC TEST ONLY'||core.model!==model)||profile==='color-ir-initialized-20us'&&typeof core.start!=='function'||profile==='original-id-packet-512cycles'&&(model!=='id'||peerModel!==model||allowLabPair||core?.stamp!=='SYNTHETIC TEST ONLY'||core.model!==model||core.profile!=='original-id-4MiB'||typeof core.start!=='function')||profile==='paradise-gpio-ready-50us'&&(model!=='paradise'||peerModel!==model||allowLabPair||core?.stamp!=='SYNTHETIC TEST ONLY'||core.model!==model||core.profile!=='paradise-gpio-ready-v1'||typeof core.ready!=='function'||typeof core.start!=='function')||profile==='color-ir-nor-20us'&&(!['ps','idl'].includes(model)||peerModel!==model||allowLabPair||core?.stamp!=='SYNTHETIC TEST ONLY'||core.model!==model||core.role!==role||core.profile!=='color-ir-nor-generated-v1'||typeof core.ready!=='function'||typeof core.start!=='function'))throw Error('Unreviewed generated timing profile.');
  // Version 2 binds the generated fixed 50-us packet contract on both
  // peers before any native attach. The shared production NetWire stays
  // unchanged at a 1000-us round request; this adapter is diagnostic-only.
  this.#version=profile==='paradise-packet-50us'?2:profile==='color-ir-packet-20us'?3:profile==='color-ir-initialized-20us'?4:profile==='original-id-packet-512cycles'?5:profile==='paradise-gpio-ready-50us'?9:profile==='color-ir-nor-20us'?10:VERSION;
  if(this.#version===3||this.#version===4||this.#version===5||this.#version===9||this.#version===10){
   if(this.#version===4||this.#version===5||this.#version===9||this.#version===10)this.#nativeStart=()=>core.start();
   if(this.#version===9||this.#version===10)this.#nativeReady=()=>core.ready()===true;
   // Signed versions 3/4 bind Color IR 20-us steps; version 5 independently
   // binds original iD to 512 CPU cycles, never microseconds. Attach/detach
   // are distinct native operations on these single-use diagnostic ports.
   let stage='new';const step=this.#version===5?512:this.#version===9?50:20;
   this.#core=Object.freeze({
    wire_clear(){if(stage==='new'){stage='attached';if(core.attach()===true)return true;stage='closed';return false;}if(stage==='attached'){stage='closed';return core.detach();}return false;},
    wire_take(){if(stage!=='attached')throw Error('Generated native diagnostic detached');return core.take();},
    wire_rx(bytes){if(stage!=='attached')throw Error('Generated native diagnostic detached');return core.offer(bytes);},
    tick(requested){if(stage!=='attached'||requested!==1000)throw Error('Unexpected native diagnostic round contract');return core.tick(step);}
   });
  }else this.#core=this.#version===2?Object.freeze({wire_clear:()=>core.wire_clear(),wire_take:()=>core.wire_take(),wire_rx:bytes=>core.wire_rx(bytes),tick(requested){if(requested!==1000)throw Error('Unexpected diagnostic round contract');return core.tick(50);}}):core;this.#send=send;this.#onClose=onClose;this.#model=models[model];this.#peerModel=models[peerModel];this.#role=role==='offer'?1:2;this.#room=roomBytes(room);
 }
 #frame(kind,bytes=new Uint8Array()){
  if(this.#closed)throw Error('Diagnostic session closed');
  const frame=new Uint8Array(HEADER+bytes.length),d=new DataView(frame.buffer);d.setUint32(0,MAGIC);d.setUint8(4,this.#version);d.setUint8(5,kind);d.setUint8(6,this.#model);d.setUint8(7,this.#role);frame.set(this.#room,8);frame.set(bytes,HEADER);this.#send(frame);
 }
 start(){
  if(this.#closed||this.#localHello)return false;
  this.#localHello=true;try{this.#frame(HELLO);return !this.#closed;}catch(e){return this.close(e.message);}
 }
 ready(){
  if(this.#closed||this.#localReady||!this.#localHello||!this.#remoteHello)return false;
  if(!this.#checkReady(false))return false;
  this.#localReady=true;try{this.#frame(READY);this.#attach();return !this.#closed;}catch(e){return this.close(e.message);}
 }
 #checkReady(required){
  if(this.#closed||this.#checkingNativeReady)return false;
  if(!this.#nativeReady)return true;
  this.#checkingNativeReady=true;
  try{
   const ok=this.#nativeReady()===true;
   if(this.#closed)return false;
   if(!ok&&required)return this.close('Generated native readiness lost after review');
   return ok;
  }catch(e){return this.close('Generated native readiness unavailable: '+e.message);}
  finally{this.#checkingNativeReady=false;}
 }
 #attach(){
  if(this.#wire||this.#closed||this.#attaching||!this.#localReady||!this.#remoteReady)return;
  this.#attaching=true;
  try{if(!this.#checkReady(true))return;let candidate;try{candidate=new NetWire(this.#core,bytes=>this.#frame(SLICE,bytes));}catch(e){throw Error('discard generated endpoint: native attach refused: '+e.message);}if(this.#closed){try{candidate.close('canceled during native attach');}catch{this.#reason='discard generated endpoint: native detach failed';}return;}this.#wire=candidate;}
  finally{this.#attaching=false;}
 }
 startNative(){
  if(this.#closed||!this.#nativeStart||!this.#wire||this.#localStart)return false;
  if(!this.#checkReady(true))return false;
  this.#localStart=true;try{this.#frame(NATIVE_START);this.#activateNative();return !this.#closed;}catch(e){return this.close(e.message);}
 }
 #activateNative(){
  if(this.#closed||!this.#nativeStart||!this.#wire||!this.#localStart||!this.#remoteStart||this.#nativeActive||this.#startingNative)return;
  this.#startingNative=true;try{if(!this.#checkReady(true))return;this.#nativeStart();if(!this.#closed)this.#nativeActive=true;}finally{this.#startingNative=false;}
 }
 pulse(){
  if(this.#closed||!this.#wire||this.#nativeStart&&!this.#nativeActive)return false;
  try{const ok=this.#wire.pulse();if(this.#wire.closed)this.close(this.#wire.reason);return ok&&!this.#closed;}catch(e){return this.close('discard generated endpoint: native failure and cleanup refused');}
 }
 receive(buffer){
  if(this.#closed)return false;
  if(!(buffer instanceof ArrayBuffer)||buffer.byteLength<HEADER||buffer.byteLength>HEADER+LIMIT)return this.close('invalid diagnostic frame size');
  const d=new DataView(buffer),bytes=new Uint8Array(buffer);
  if(d.getUint32(0)!==MAGIC||d.getUint8(4)!==this.#version||d.getUint8(6)!==this.#peerModel||d.getUint8(7)!==(3-this.#role)||!this.#room.every((n,i)=>bytes[8+i]===n))return this.close('wrong diagnostic version, model, peer role or room');
  const kind=d.getUint8(5);
  if(kind===HELLO){
   if(buffer.byteLength!==HEADER||this.#remoteHello)return this.close('duplicate or malformed hello');
   this.#remoteHello=true;return true;
  }
  if(kind===READY){
   if(buffer.byteLength!==HEADER||!this.#localHello||!this.#remoteHello||this.#remoteReady)return this.close('unreviewed or repeated readiness');
   this.#remoteReady=true;try{this.#attach();return !this.#closed;}catch(e){return this.close(e.message);}
  }
  if(kind===NATIVE_START){
   if(!this.#nativeStart||!this.#wire||!this.#localReady||!this.#remoteReady||buffer.byteLength!==HEADER||this.#remoteStart)return this.close('invalid native diagnostic start vote');
   if(!this.#checkReady(true))return false;
   this.#remoteStart=true;try{this.#activateNative();return !this.#closed;}catch(e){return this.close(e.message);}
  }
  if(kind!==SLICE||!this.#wire||this.#nativeStart&&!this.#nativeActive||buffer.byteLength<HEADER+8)return this.close('slice before both peers ready');
  try{this.#wire.receive(buffer.slice(HEADER));if(this.#wire.closed)return this.close(this.#wire.reason);return true;}catch(e){return this.close('discard generated endpoint: native receive and cleanup refused');}
 }
 close(reason='detached'){
  if(!this.#closed){this.#closed=true;this.#reason=String(reason);try{this.#wire?.close(reason);}catch{this.#reason='discard generated endpoint: native detach failed';}try{this.#onClose(this.#reason);}catch{/* Diagnostic stays closed. */}}
  return false;
 }
 get phase(){return this.#closed?'closed':this.#wire?(this.#nativeStart&&this.#nativeActive?'both-started':'both-ready'):this.#remoteHello&&this.#localHello?'reviewed':'waiting-peer';}
 get completed(){return this.#wire?.completed??0;}
 get closed(){return this.#closed;}
 get reason(){return this.#reason;}
}
