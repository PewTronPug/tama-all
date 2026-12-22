// Source-only private fixture, not the shipped Player and not a Station/app adapter.
export const MEETS_TOY_IR_FIXTURE_SHA256='98b2a9c1531767cb93bf563c316a07a40cce9cdd8592f7c1f5f4fb752da97e2d';
const exportsExpected=['meets_ir_advance','meets_ir_irq','meets_ir_receive','meets_ir_reset','meets_ir_send','memory'];
export async function openMeetsToyIrFixture(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length!==2136) throw new Error('Unknown toy IR fixture binary');
  const owned=Uint8Array.from(bytes);
  const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',owned)),
    b=>b.toString(16).padStart(2,'0')).join('');
  if(sha!==MEETS_TOY_IR_FIXTURE_SHA256) throw new Error('Unknown toy IR fixture binary');
  const module=await WebAssembly.compile(owned);
  if(WebAssembly.Module.imports(module).length ||
      JSON.stringify(WebAssembly.Module.exports(module).map(x=>x.name).sort())!==JSON.stringify(exportsExpected)) {
    throw new Error('Unexpected toy IR fixture ABI');
  }
  const {exports:e}=await WebAssembly.instantiate(module);
  e.meets_ir_reset();
  let closed=false;
  const run=(fn,...args)=>{
    if(closed)throw new Error('Toy IR fixture is closed');
    try { return fn(...args); } catch(err) { closed=true; throw err; }
  };
  const uint=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
  return Object.freeze({
    send(side,byte) {
      if(!uint(side,0,1)||!uint(byte,0,255)) throw new Error('Bad toy IR input');
      return run(e.meets_ir_send,side,byte)===1;
    },
    advance(cycle) {
      if(!uint(cycle,100000,1000000)) throw new Error('Bad generated cycle');
      return run(e.meets_ir_advance,cycle)===1;
    },
    receive(side) {
      if(!uint(side,0,1)) throw new Error('Bad toy IR side');
      const byte=run(e.meets_ir_receive,side);
      return byte===-1?null:byte;
    },
    irq(side) {
      if(!uint(side,0,1)) throw new Error('Bad toy IR side');
      return run(e.meets_ir_irq,side)===1;
    },
    close() { if(!closed)run(e.meets_ir_reset); closed=true; }
  });
}
export async function exerciseMeetsToyIrFixture(bytes) {
  const a=await openMeetsToyIrFixture(bytes), b=await openMeetsToyIrFixture(bytes);
  const assert=(flag,where)=>{if(!flag)throw new Error('Toy IR diagnostic: '+where);};
  try {
    assert(a.receive(0)===null && a.receive(1)===null && !a.irq(1),'initial empty endpoints');
    for(let i=0;i<16;i++)assert(a.send(0,0xA0+i),'TX FIFO');
    assert(!a.send(0,0xB0),'bounded native TX');
    assert(a.advance(100999)&&a.receive(1)===null&&!a.irq(1),'no early TX handoff');
    assert(a.advance(101000)&&a.irq(1)&&b.receive(1)===null,'completed TX and isolated instance');
    assert(!a.advance(100999)&&!a.advance(102001),'clock stale or excessive delta');
    assert(a.send(0,0xB0),'native TX regained room');
    for(let t=102000;t<=117000;t+=1000)assert(a.advance(t),'bounded step');
    for(let i=0;i<16;i++)assert(a.receive(1)===0xA0+i,'RX ordering');
    assert(a.receive(1)===0xB0 && !a.irq(1) && a.receive(1)===null,'no lost byte under backpressure');
    assert(a.send(1,0x04)&&a.receive(0)===null&&a.advance(118000)&&a.receive(0)===0x04,'reverse flow');
    return Object.freeze({stamp:'SOFTWARE TESTED: GENERATED TOY IR ONLY', bytesDelivered:18,
      isolatedInstances:2, stationVerified:false, unlocks:false});
  } finally { a.close(); b.close(); }
}
