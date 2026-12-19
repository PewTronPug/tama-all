import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {NetWire} from './net-wire.mjs';
const child=spawn('python',['relay.py'],{env:{...process.env,PORT:'0'}});
try {
  const port=String((await once(child.stdout,'data'))[0]).trim();
  const url='ws://127.0.0.1:'+port+'/room/KwFw5FcBd94oo9oA3yjvKg';
  const mk=(seed)=>{
    const rx=[];let t=0,clear=0;
    return {rx,core:{tick(n){t+=n},wire_take(){return Uint8Array.of(seed,t/1000)},wire_rx(b){rx.push([...b]);return true},wire_clear(){++clear;return true}},ticks:()=>t,clear:()=>clear};
  };
  const a=mk(11),b=mk(22);
  const sockets=[new WebSocket(url),new WebSocket(url)];
  let ready=0;const wires=sockets.map((w,i)=>{
    w.binaryType='arraybuffer';const wire=new NetWire(i?b.core:a.core, m=>w.send(m));
    w.onmessage=({data})=>{if(data==='READY') ++ready;else wire.receive(data);};
    w.onclose=()=>wire.close();
    return wire;
  });
  const until=async f=>{for(let n=0;n<400&&!f();n++)await sleep(5);assert(f())};
  await until(()=>ready===2);
  const third=new WebSocket(url); const [rejection]=await once(third,'close');assert.equal(rejection.code,1008);
  for(let i=1;i<=64;i++){
    assert(wires[0].pulse());
    await sleep(2);
    assert.equal(wires[0].pulse(),false); // peer has not granted a slice
    assert.equal(a.ticks(),i*1000);
    assert(wires[1].pulse());
    await until(()=>wires.every(w=>w.completed===i));
  }
  assert.deepEqual(a.rx,Array.from({length:64},(_,i)=>[22,i+1]));
  assert.deepEqual(b.rx,Array.from({length:64},(_,i)=>[11,i+1]));
  sockets[0].close();
  await until(()=>wires.every(w=>w.closed));
  assert.equal(a.clear(),2);assert.equal(b.clear(),2);
  const fake=mk(0), w=new NetWire(fake.core,()=>{});
  w.receive(new ArrayBuffer(7));assert(w.closed);assert.equal(fake.ticks(),0);
  console.log('64 ordered rounds / 128 exact frames; waiting freeze, third-peer rejection, malformed frame and queue cleanup passed');
} finally {child.kill();}
