import {snapshotCompanionExpected} from './local-store.mjs';
import {PARADISE_WIRE_PATHS,requireParadiseWireLock} from './devices/paradise-native-boundary.mjs';
import {SMART_WIRE_PATHS,requireSmartWireLock} from './devices/smart-native-boundary.mjs';
import {FOURU_WIRE_PATHS,requireFouruWireLock} from './devices/fouru-native-boundary.mjs';
import {PS_WIRE_PATHS,requirePsWireLock} from './devices/ps-native-boundary.mjs';
import {deviceFor} from './registry.mjs';
import {FLAGS,KINDS} from './types.mjs';
const enc=new TextEncoder();
async function hash(bytes,crypto){
 if(!crypto?.subtle)throw Error('Secure browser context required.');
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
}
export function createAdapter(deviceId,store,{crypto=globalThis.crypto}={}){
 const d=deviceFor(deviceId);
 function payload(input){
  const {kind,bytes,deviceId,profile}=input??{};
  if(!KINDS.includes(kind)||!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>32768)
   throw Error('Invalid or oversized Companion payload.');
  if(deviceId!==d.id||profile!==d.profile)throw Error('Payload does not match this device and profile.');
  return [kind,new Uint8Array(bytes)];
 }
 async function receipt(input,warning){
  const [recordKind,b]=payload(input);
  return Object.freeze({deviceId:d.id,adapterId:d.adapterId,mode:'simulated',recordKind,payloadHash:await hash(b,crypto),
   acceptedByGuest:false,persistedAfterReload:false,warnings:Object.freeze([warning]),timestamp:new Date().toISOString()});
 }
 return Object.freeze({
  probeCapabilities:()=>Object.freeze({deviceId:d.id,profile:d.profile,local:d.wire?FLAGS.SIMULATED:FLAGS.ARCHIVE,
    wire:d.wire?FLAGS.GATED:null,liveEnabled:false,...(d.id==='paradise'?{wirePaths:Object.fromEntries(Object.entries(PARADISE_WIRE_PATHS).filter(([key])=>key!=='inspect-uart')),diagnostics:{uart:PARADISE_WIRE_PATHS['inspect-uart']}}:d.id==='ps'?{wirePaths:PS_WIRE_PATHS}:d.id==='smart'?{wirePaths:{card:{...SMART_WIRE_PATHS['tamasma-card'],locked:true},station:{...SMART_WIRE_PATHS['smart-station'],locked:true}},diagnostics:{internalNor:SMART_WIRE_PATHS['internal-nor']}}:Object.hasOwn(FOURU_WIRE_PATHS,d.id)?{wirePaths:{touch:FOURU_WIRE_PATHS[d.id]}}:{})}),
  createSnapshot:()=>store.snapshot(),
  restoreSnapshot:(s,expected,options)=>store.restore(s,expected,options),
  stagePayload:input=>receipt(input,'Inspected locally. Not sent to the game.'),
  simulateLocal:async (input,{expected,isCurrent=()=>true}={})=>{
   if(!d.wire)throw Error('Read-only Archive.');
   const approved=snapshotCompanionExpected(expected,d.id);
   if(typeof isCurrent!=='function'||!isCurrent())throw Error('Companion workspace closed.');
   const r=await receipt(input,'Saved in Companion only. No guest transfer.');
   if(!isCurrent())throw Error('Companion workspace closed.');
   await store.updateWithUndo(v=>({...v,log:[r,...v.log].slice(0,100)}),approved,{isCurrent});
   return r;
  },
  attemptWireTransfer:async input=>{if(d.id==='paradise'){if((input?.device??input?.model)!=='paradise')throw Error('Locked: wrong Paradise model.');requireParadiseWireLock({model:d.id,action:input?.action});throw Error('Locked: a UART diagnostic cannot authorize a game transfer.');}if(d.id==='ps')return requirePsWireLock(input);if(d.id==='smart'){requireSmartWireLock(input);throw Error('Locked: a read-only Smart diagnostic cannot authorize a game transfer.');}if(Object.hasOwn(FOURU_WIRE_PATHS,d.id))return requireFouruWireLock(d.id,input);throw Error(d.wire?'Locked: this device and action require a verified stock fixture.':'This model has no companion port.');}
 });
}
export const draftPayload=(d,kind,data)=>({deviceId:d.id,profile:d.profile,kind,bytes:enc.encode(JSON.stringify(data))});
