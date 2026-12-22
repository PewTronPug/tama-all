import{test}from'node:test';import assert from'node:assert/strict';import{readFile}from'node:fs/promises';import{createHash}from'node:crypto';
import{openFriendsBrowserTrace}from'./friends-browser-trace.mjs';
const binary=await readFile(new URL('./friends-browser-trace.wasm',import.meta.url)),firmware=new Uint8Array(786432);
firmware.fill(0xea,0x4000);firmware.set([0xad,0x16,0x30,0xad,0x70,0x30,0x4c,0,0xc0],0x4000);firmware[0x4020]=0x40;
for(let i=0x7fc0;i<0x7fe0;i+=2){firmware[i]=0x20;firmware[i+1]=0xc0;}
firmware[0x7ffc]=0;firmware[0x7ffd]=0xc0;
const hash=b=>createHash('sha256').update(b).digest('hex'),review={model:'friends',revision:'GENERATED',firmwareSha256:hash(firmware)},args={binary,firmware,review,authorized:true,fixtureMode:'synthetic'};
test('actual Friends native scheduler observer and unobserved checkpoint bytes identical',async()=>{
 const a=await openFriendsBrowserTrace(args),b=await openFriendsBrowserTrace(args);
 try{assert(a.start(4096));assert(!a.start(1));await assert.rejects(a.capture(),/Stop Friends observer/);
  for(let n=0;n<3;n++){a.tick(100);b.tick(100);}
  const r=a.finish();assert(r.count>0);assert(!r.truncated);assert.equal(r.stamp,'SYNTHETIC TEST ONLY');assert(r.records.every(x=>x.address==='0x3016'||x.address==='0x3070'));assert(!r.guestVerified&&!r.unlocks);
  const p=await a.capture(),q=await b.capture();assert.deepEqual(p,q);assert.deepEqual(a.frame(),b.frame());
  const shipped=await readFile(new URL('../t7-local/t7-local.wasm',import.meta.url));assert.equal(hash(shipped),'76fe744b1f016c693c880d9e3596cd7da7d5998366bce067ef4567c90e83f9cf');
  const {instance:{exports:e}}=await WebAssembly.instantiate(shipped);e._initialize();const v=(ptr,n)=>new Uint8Array(e.memory.buffer,ptr,n);v(e.t7_rom_buffer(),firmware.length).set(firmware);v(e.t7_identity_buffer(),32).set(Buffer.from(review.firmwareSha256,'hex'));assert.equal(e.t7_open_local(1,firmware.length),1);
  for(let n=0;n<3;n++)assert.equal(e.t7_tick_microseconds(100),1);
  assert.equal(e.t7_capture_pair(),1);assert.deepEqual(p.subarray(36,36+4098),v(e.t7_checkpoint_eeprom_buffer(),4098));assert.deepEqual(p.subarray(36+4098),v(e.t7_checkpoint_buffer(),2398));assert.deepEqual(a.frame(),v(e.t7_lcd_rgba(),48*31*4));
  const c=await openFriendsBrowserTrace({...args,checkpoint:p,checkpointSha256:hash(p)});try{assert.deepEqual(await c.capture(),p);}finally{c.free();}
 }finally{a.free();b.free();}
});
test('bounded real observed overflow, cancel and model isolation',async()=>{
 const a=await openFriendsBrowserTrace(args);try{assert(a.start(1));a.tick(500);const r=a.finish();assert.equal(r.count,1);assert(r.dropped>0&&r.truncated);assert(a.start(4));a.cancelTrace();assert.throws(()=>a.finish(),/Start one/);}finally{a.free();}
 await assert.rejects(openFriendsBrowserTrace({...args,review:{...review,model:'tamago'}}),/Friends/);
 await assert.rejects(openFriendsBrowserTrace({...args,checkpointSha256:'0'.repeat(64)}),/Friends/);
 await assert.rejects(openFriendsBrowserTrace({...args,checkpoint:new Uint8Array(6532),checkpointSha256:'0'.repeat(64)}),/checkpoint/);
 const wrong=firmware.slice();wrong[0x3ffc]=5;await assert.rejects(openFriendsBrowserTrace({...args,firmware:wrong,review:{...review,firmwareSha256:hash(wrong)}}),/profile refused/);
});
