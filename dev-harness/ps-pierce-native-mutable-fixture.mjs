// Separate generated-only native SIO program/erase lab; not a retail pack writer.
export const PIN='c2a98c3d4a15cbfed44fb727c672dbf45050dc8a465914f1b91b32317ef79c56';
const expect=(actual,want,label)=>{if(actual!==want)throw Error(label+': '+actual+' != '+want);};
const gen=a=>(a^(a>>8)^(a>>16)^0x53)&255;
export async function runMutablePierceFixture(bytes){
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 expect(hash,PIN,'Generated fixture pin');
 const mod=await WebAssembly.compile(bytes);expect(WebAssembly.Module.imports(mod).length,0,'No external input');
 const open=async model=>{
  const {exports:e}=await WebAssembly.instantiate(mod);e._initialize();
  const api=Object.fromEntries(Object.entries(e).filter(([k])=>k.startsWith('color_pierce_fixture_')).map(([k,v])=>[k.slice('color_pierce_fixture_'.length),v]));
  expect(api.advance(1),0,'Pre-open tick refused');expect(api.checkpoint_ptr(),0,'Pre-open readback closed');expect(api.open(model),1,'Open exact generated image');
  return {...api,memory:e.memory};
 };
 const tx=(a,command,tail=[])=>{expect(a.select(1),1,'Select');expect(a.byte(command),255,'Command');const out=tail.map(x=>a.byte(x));expect(a.select(0),1,'Deselect');return out;};
 const addr=a=>[(a>>16)&255,(a>>8)&255,a&255];
 const read=(a,at,n)=>tx(a,3,[...addr(at),...Array(n).fill(0)]).slice(3);
 const status=a=>tx(a,5,[0])[0];
 const checkpoint=a=>{
  const n=a.save();expect(n,98128,'Native CCP1 size');
  const p=a.checkpoint_ptr();if(!p)throw Error('No snapshot pointer');
  const b=new Uint8Array(a.memory.buffer,p,n).slice(),d=new DataView(b.buffer);
  expect(String.fromCharCode(...b.slice(0,4)),'CCP1','Magic');expect(d.getUint32(20,true),0,'Internal NOR unchanged');expect(d.getUint32(24,true),0,'No live NOR overlays');return b;
 };
 const a=await open(13),b=await open(13),foreign=await open(12);
 const baseline=checkpoint(a);expect(checkpoint(b).length,baseline.length,'Independent baseline');
 expect(foreign.attach(),0,'Independent iD L refuses fixture');expect(a.attach(),1,'Attach private generated card');expect(b.attach(),1,'Second card isolated');
 const at=0x01ff;expect(read(a,at,1)[0],gen(at),'Original byte');
 expect(status(a),0,'Idle');tx(a,6);expect(status(a),2,'Write enable');
 tx(a,2,[...addr(at),0x00,0x0f]);expect(status(a),1,'Program busy; WEL cleared');expect(a.save(),0,'No checkpoint attached or busy');
 expect(a.advance(1),1,'Partial synthetic ticks');expect(status(a),1,'Still busy after status transaction');expect(a.advance(1),1,'Commit generated program');expect(status(a),0,'Idle after completion');
 expect(read(a,at,1)[0],0,'Programmed last page byte');expect(read(a,0x100,1)[0],gen(0x100)&0x0f,'Page wrap at first byte');expect(read(a,0x200,1)[0],gen(0x200),'Next page unchanged');
 expect(read(b,at,1)[0],gen(at),'Independent card unchanged');
 tx(a,6);tx(a,2,[...addr(at),0xff]);expect(a.advance(2),1,'Second program');expect(read(a,at,1)[0],0,'NOR cannot turn 0 bits into 1 by programming');
 tx(a,6);tx(a,0x20,addr(at));expect(status(a),1,'Erase busy');expect(a.advance(3),1,'Partial erase');expect(status(a),1,'Still busy');expect(a.advance(1),1,'Erase completes');
 expect(read(a,at,1)[0],255,'Erased sector');expect(read(a,0xfff,1)[0],255,'Last sector byte erased');expect(read(a,0x1000,1)[0],gen(0x1000),'Adjacent sector untouched');
 expect(a.detach(),1,'Clean eject');const after=checkpoint(a);expect(after.length,baseline.length,'Checkpoint shape');
 expect(a.attach(),1,'Same generated card reseated');expect(read(a,at,1)[0],255,'Card media retained on clean power cycle');
 expect(a.detach(),1,'Re-eject');checkpoint(a);
 tx(b,6);tx(b,2,[...addr(at),0]);expect(b.detach(),0,'Busy eject quarantined; no clean checkpoint');expect(b.save(),0,'Interrupted save rejected');expect(b.attach(),0,'Discard remains latched');
 const c=await open(13);expect(c.attach(),1,'Fresh synthetic card generation');expect(read(c,at,1)[0],gen(at),'Fresh generation cannot inherit other card writes');expect(c.select(1),1,'Select');expect(c.byte(2),255,'Program command');expect(c.byte(0),255,'Address byte');expect(c.byte(1),255,'Address byte');expect(c.byte(255),-1,'Missing write enable rejected');expect(c.detach(),0,'Faulted detach quarantined');expect(c.save(),0,'No faulted save');
 expect(foreign.save(),98128,'Foreign generated core untouched');
 return {stamp:'GENERATED NATIVE MUTABLE CARD ONLY',model:'ps',guestVerified:false,unlocks:false};
}
