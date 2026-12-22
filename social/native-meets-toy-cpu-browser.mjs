// Two separate actual native generated ARM T18_LINK toy UART guests.
// Host batch forwarding only after native TX deadline; native RX pacing.
const eq=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const digest=async x=>new Uint8Array(await crypto.subtle.digest('SHA-256',x));
const hex=x=>Array.from(x,v=>v.toString(16).padStart(2,'0')).join('');
const fail=(ok,msg)=>{if(!ok)throw Error(msg);};
const bytes=async path=>new Uint8Array(await(await fetch(path)).arrayBuffer());
const word=(b,o)=>new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(o,true);
const packets=[Uint8Array.of(0xa5,0x3c,0x81,0x6e),Uint8Array.of(0x47,0xd2,0x95,0xb0)];
export async function run({firmwareSha,wasmSha,terminal}){
 const [rom,wasm]=await Promise.all([bytes('/generated.bin'),bytes('/candidate.wasm')]);
 fail(rom.length===0x800000&&hex(await digest(rom))===firmwareSha&&hex(await digest(wasm))===wasmSha,'generated identity mismatch');
 const mod=await WebAssembly.compile(wasm);fail(WebAssembly.Module.imports(mod).length===0,'unexpected imports');
 const issued=new WeakSet(),guests=[];
 const open=async(lane)=>{const {exports:e}=await WebAssembly.instantiate(mod);e._initialize();
  const local=(p,n)=>new Uint8Array(e.memory.buffer,p,n);
  const buf=(data,fn)=>{const p=e.pp_d2_toy_alloc(data.length);fail(!!p,'allocation');try{local(p,data.length).set(data);return fn(p,data.length);}finally{e.pp_d2_toy_free(p);}};
  const output=(size,fn)=>{const p=e.pp_d2_toy_alloc(size);fail(!!p,'allocation');try{return fn(p,size)?local(p,size).slice():null;}finally{e.pp_d2_toy_free(p);}};
  fail(buf(rom,(p,n)=>e.pp_d2_toy_open(p,n,lane))===1,'boot');
  const cap=()=>({raw:output(e.pp_web_on_save_size(),p=>{e.pp_web_on_save(p);return true;}),frame:output(128*128*4,p=>{e.pp_web_on_frame(p);return true;})});
  const save=async()=>{const n=e.pp_d2_toy_checkpoint_size();fail(n>0,'pending checkpoint refused');const data=output(n,(p,n)=>e.pp_d2_toy_capture(p,n));fail(data&&eq(data,cap().raw),'capture');
   const token=Object.freeze({data,sha:hex(await digest(data)),lane});issued.add(token);return token;
  };
  const restore=async token=>{fail(issued.has(token)&&token.lane===lane,'unissued or wrong lane');const data=token.data.slice();fail(token.sha===hex(await digest(data))&&buf(data,(p,n)=>e.pp_d2_toy_restore(p,n))===1,'native restore refused');};
  const g={e,lane,cap,save,restore,start:()=>e.pp_d2_toy_start(),tick:us=>fail(e.pp_d2_toy_tick(us)===1,'tick'),take:()=>output(4,(p,n)=>e.pp_d2_toy_take(p,n)),offer:v=>buf(v,(p,n)=>e.pp_d2_toy_offer(p,n)),cycles:()=>e.pp_d2_toy_cycles(),deadline:()=>e.pp_d2_toy_tx_deadline(),free:()=>new Uint8Array(e.memory.buffer).fill(0)};
  guests.push(g);return g;
 };
 const compare=(actual,previous,e)=>{const x=actual.raw,y=previous.raw,regs=e.tg18_d2_toy_register_offset(),count=e.tg18_d2_toy_register_count_offset();
  fail(x.length===y.length&&eq(actual.frame,previous.frame)&&!eq(x,y)&&count===regs+2048,'comparison layout');
  const map=b=>{const m=new Map();for(let i=0;i<256;i++){const a=word(b,regs+8*i),v=word(b,regs+8*i+4);if(a!==1)m.set(a,v);}return m;};
  const old=map(y),fresh=map(x);for(const a of [0xd0100030,0xd0100034,0xd0100038,0xd03001fc]){fail(!old.has(a)&&fresh.get(a)===0,'unexpected new register');fresh.delete(a);}
  fail(old.size===fresh.size&&[...old].every(([a,v])=>fresh.get(a)===v)&&word(x,count)-word(y,count)===4&&eq(x.subarray(0,regs),y.subarray(0,regs))&&eq(x.subarray(count+4),y.subarray(count+4)),'unexpected native state difference');
  let changes=0;for(let i=0;i<x.length;i++)changes+=x[i]!==y[i];fail(changes===14,'raw difference beyond known 14 bytes');
 };
 const words=g=>{const raw=g.cap().raw,off=raw.length-0x800000-0x20000+0x100;return Array.from({length:4},(_,i)=>word(raw,off+4*i));};
 const exchange=(a,b,partial=false)=>{
  const frozenB=b.cycles();fail(a.start()===1&&b.cycles()===frozenB,'first ready freezes peer');
  const frozenA=a.cycles();fail(b.start()===1&&a.cycles()===frozenA,'second ready no advance');
  for(const g of [a,b])fail(g.e.pp_d2_toy_txn()===4&&!g.take()&&g.e.pp_d2_toy_checkpoint_size()===0,'premature take/ checkpoint');
  fail(a.cycles()-b.cycles()<=32n&&b.cycles()-a.cycles()<=32n,'native scheduler overshoot');
  const ready=[null,null];let spins=0;
  while(ready.some(c=>c===null)){fail(spins++<20,'TX deadline');for(const g of [a,b]){
   if(ready[g.lane]!==null){fail(g.cycles()===ready[g.lane],'ready peer advanced');continue;}
   if(g.cycles()<g.deadline())g.tick(20);
   if(g.cycles()>=g.deadline())ready[g.lane]=g.cycles();
  }}
  const av=a.take(),bv=b.take();fail(eq(av,packets[0])&&eq(bv,packets[1])&&!a.take()&&a.cycles()===ready[0]&&b.cycles()===ready[1],'native packets/ready frozen');
  fail(a.offer(av)===0&&b.offer(bv.subarray(0,3))===0&&a.offer(bv)===1&&b.offer(av)===1&&a.cycles()===ready[0]&&b.cycles()===ready[1],'offer boundary');
  fail(a.offer(bv)===0&&b.offer(av)===0,'duplicate offer');
  for(const g of [a,b]){fail(g.e.pp_d2_toy_waiting()===4&&g.e.pp_d2_toy_checkpoint_size()===0,'pending ingress');g.tick(1);}
  for(const g of [a,b])fail(g.e.pp_d2_toy_consumed()>0&&g.e.pp_d2_toy_consumed()<4&&g.e.pp_d2_toy_checkpoint_size()===0,'partial native timing');
  if(partial)return;
  spins=0;while([a,b].some(g=>!g.e.pp_d2_toy_checkpoint_size()||!eq(words(g),packets[1-g.lane]))){fail(spins++<30,'native RX');for(const g of [a,b])g.tick(20);}
  return [a,b].map(g=>{const native=words(g),ticks=Array.from({length:4},(_,i)=>g.e.pp_d2_toy_rx_cycle(i)),pace=g.e.pp_d2_toy_byte_cycles();
   fail(eq(native,packets[1-g.lane])&&ticks.slice(1).every((t,i)=>t-ticks[i]>=pace)&&g.e.pp_d2_toy_native_rx_count()===0&&g.e.pp_d2_toy_waiting()===0&&g.e.pp_d2_toy_consumed()===4&&word(g.cap().raw,12+15*4)===terminal,'native RX/PC/pace');
   return {lane:g.lane,readyBarrier:String(ready[g.lane]),received:native,ticks:ticks.map(String),pace:String(pace),cycles:String(g.cycles())};
  });
 };
 try{
  const a=await open(0),b=await open(1);a.tick(50);b.tick(50);
  const bases=await Promise.all([a.save(),b.save()]),baseStates=[a.cap(),b.cap()];
  const observations=exchange(a,b),displaced=await Promise.all([a.save(),b.save()]),terminalStates=[a.cap(),b.cap()];
  for(const lane of [0,1]){
   const rolled=await open(lane);let rejected=false;try{await rolled.restore(bases[1-lane]);}catch{rejected=true;}fail(rejected,'cross lane token');
   await rolled.restore(bases[lane]);compare(rolled.cap(),baseStates[lane],rolled.e);rolled.free();
   const retained=await open(lane);await retained.restore(displaced[lane]);compare(retained.cap(),terminalStates[lane],retained.e);retained.free();
  }
  const c=await open(0),d=await open(1);c.tick(50);d.tick(50);exchange(c,d,true);
  for(const g of [c,d]){let refused=false;try{await g.save();}catch{refused=true;}fail(refused,'pending cancel capture');g.free();}
  for(const lane of [0,1]){const g=await open(lane);await g.restore(bases[lane]);compare(g.cap(),baseStates[lane],g.e);g.free();}
  fail((await a.save()).sha===displaced[0].sha&&(await b.save()).sha===displaced[1].sha,'displaced state');
  return {stamp:'SYNTHETIC TEST ONLY',nativePeerBytes:8,observations,cancelRollback:true,rollbackExact:true,stockVerified:false,unlocks:false};
 }finally{guests.forEach(g=>g.free());rom.fill(0);wasm.fill(0);}
}
