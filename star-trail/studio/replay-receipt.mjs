// A bounded, data-only command receipt, not an emulator save. Never contains ROM,
// mutable flash, RAM, packets, a device key, or pixels. Hashes only bind inputs.
export const CAPS=Object.freeze({steps:24000,elapsed:360000,bytes:48174});
export const OP=Object.freeze({tick:0,input:1,arm:2,visit:3,confirm:4,star:5,observe:6});
const PREFIX=Object.freeze([0x54,0x47,0x52,0x50,0x01,0x00,0x00,0x00]); // TGRP version 1
const FIXED=8+32*4+2+2+2; // tag, ROM/pre-state/build/LCD hashes, two generations, count
const CHECK=32;
const integer=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
export const hash=async x=>new Uint8Array(await crypto.subtle.digest('SHA-256',x));
const same=(a,b)=>a?.length===b?.length&&a.every((x,i)=>x===b[i]);
const knownDigest=x=>x instanceof Uint8Array&&x.length===32;
export function verifySteps(steps){
  if(!Array.isArray(steps)||!integer(steps.length,1,CAPS.steps))throw Error('Replay action limit exceeded.');
  let phase=0,elapsed=0,observed=false;const limit=[128,16,0,16,16,0], used=[0,0,0,0,0,0];
  for(const row of steps){
    if(!Array.isArray(row)||row.length!==2)throw Error('Invalid replay action.');
    const [op,x]=row;
    if(op===OP.tick){if(!integer(x,1,100)||(elapsed+=x)>CAPS.elapsed)throw Error('Replay time limit exceeded.');}
    else if(op===OP.input){if(![1,2,4].includes(x)||++used[phase]>limit[phase])throw Error('Invalid replay button or action count.');}
    else if(x!==0)throw Error('Invalid replay action argument.');
    else if(op===OP.arm&&(phase===0||phase===3))phase++;
    else if(op===OP.visit&&phase===1)phase=2;
    else if(op===OP.observe){if(phase===2)observed=true;}
    else if(op===OP.confirm&&phase===2&&observed)phase=3;
    else if(op===OP.star&&phase===4)phase=5;
    else throw Error('Replay actions are out of order.');
  }
  if(phase!==5||steps.at(-1)?.[0]!==OP.observe)throw Error('Replay does not describe a completed Star trial.');
}
function verifyOutcome(start,next){
  if(!integer(start,1,65534)||next!==start+1)throw Error('Replay generation is invalid.');
}
export async function encodeReceipt({rom,adult,build,lcd,start,next,steps}){
  for(const x of [rom,adult,build,lcd])if(!knownDigest(x))throw Error('Invalid replay identity.');
  verifyOutcome(start,next);verifySteps(steps);
  const o=new Uint8Array(FIXED+2*steps.length+CHECK),v=new DataView(o.buffer);
  o.set(PREFIX);[rom,adult,build,lcd].forEach((x,i)=>o.set(x,8+32*i));
  v.setUint16(136,start,true);v.setUint16(138,next,true);v.setUint16(140,steps.length,true);
  steps.forEach(([op,arg],i)=>o.set([op,arg],FIXED+2*i));
  o.set(await hash(o.subarray(0,o.length-CHECK)),o.length-CHECK);
  return o;
}
export async function parseReceipt(raw,{rom,adult,build}){
  if(!(raw instanceof Uint8Array)||raw.length<FIXED+CHECK+2||raw.length>CAPS.bytes||!same(raw.subarray(0,8),PREFIX))
    throw Error('Not a valid Fairy replay receipt.');
  for(const [i,x] of [rom,adult,build].entries()){
    if(!knownDigest(x)||!same(x,raw.subarray(8+32*i,40+32*i)))throw Error('Replay does not match this firmware, original adult copy, or trial build.');
  }
  const v=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
  const start=v.getUint16(136,true),next=v.getUint16(138,true),count=v.getUint16(140,true);
  if(!integer(count,1,CAPS.steps)||raw.length!==FIXED+CHECK+2*count)throw Error('Replay receipt length is invalid.');
  if(!same(await hash(raw.subarray(0,raw.length-CHECK)),raw.subarray(raw.length-CHECK)))throw Error('Replay receipt checksum is invalid.');
  verifyOutcome(start,next);
  const steps=[];for(let i=0;i<count;i++)steps.push([raw[FIXED+2*i],raw[FIXED+2*i+1]]);
  verifySteps(steps);
  return {start,next,steps,lcd:raw.slice(104,136)};
}
export function equalDigest(a,b){return same(a,b);}
