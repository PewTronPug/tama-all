// Isolated fixed generated native ARM checkpoint test. No stock or production.
const eq=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const digest=async x=>new Uint8Array(await crypto.subtle.digest('SHA-256',x));
const hex=x=>Array.from(x,v=>v.toString(16).padStart(2,'0')).join('');
const fail=(ok,msg)=>{if(!ok)throw Error(msg);};
const bytes=async path=>new Uint8Array(await(await fetch(path)).arrayBuffer());
const table=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);return c>>>0;});
const crc=b=>{let c=0xffffffff;for(const x of b)c=(c>>>8)^table[(c^x)&255];return (c^0xffffffff)>>>0;};
const view=x=>new DataView(x.buffer,x.byteOffset,x.byteLength);
const word=(x,o)=>view(x).getUint32(o,true);
const u32=n=>{const b=new Uint8Array(4);view(b).setUint32(0,n,true);return b;};
const edit=(x,o,v)=>{const b=x.slice();b.set(v,o);view(b).setUint32(b.length-4,crc(b.subarray(0,b.length-4)),true);return b;};
const join=(x,v)=>{const b=new Uint8Array(x.length+1);b.set(x);b[x.length]=v;return b;};
const T=68;
export async function run({firmwareSha,wasmSha,terminal}){
 const [rom,wasm]=await Promise.all([bytes('/generated.bin'),bytes('/candidate.wasm')]);
 fail(rom.length===0x800000&&hex(await digest(rom))===firmwareSha&&hex(await digest(wasm))===wasmSha,'generated identity mismatch');
 const mod=await WebAssembly.compile(wasm);fail(WebAssembly.Module.imports(mod).length===0,'unexpected imports');
 const guests=[],issued=new WeakSet();
 const issue=async(data,legacy=false)=>{const token=Object.freeze({data,sha:hex(await digest(data)),legacy});issued.add(token);return token;};
 const open=async(romBytes=rom)=>{const {exports:e}=await WebAssembly.instantiate(mod);e._initialize();
  const local=(p,n)=>new Uint8Array(e.memory.buffer,p,n);
  const buf=(data,fn)=>{const p=e.pp_d2_t18_test_alloc(data.length);fail(!!p,'allocation');try{local(p,data.length).set(data);return fn(p,data.length);}finally{e.pp_d2_t18_test_free(p);}};
  const output=(size,fn)=>{const p=e.pp_d2_t18_test_alloc(size);fail(!!p,'allocation');try{fn(p,size);return local(p,size).slice();}finally{e.pp_d2_t18_test_free(p);}};
  fail(buf(romBytes,(p,n)=>e.pp_web_on_open(p,n))===1,'boot');e.pp_web_on_buttons(0);
  const cap=()=>({raw:output(e.pp_web_on_save_size(),p=>e.pp_web_on_save(p)),frame:output(128*128*4,p=>e.pp_web_on_frame(p))});
  const save=async()=>{const data=output(e.pp_d2_t18_checkpoint_size(),(p,n)=>fail(e.pp_d2_t18_checkpoint_capture(p,n)===1,'capture'));const r=data.length-T;
   fail(eq(data.subarray(0,r),cap().raw)&&new TextDecoder().decode(data.subarray(r,r+8))==='D2T18CP1'&&word(data,r+8)===1&&word(data,r+12)===T&&word(data,r+16)===r&&hex(data.subarray(r+32,r+64))===firmwareSha&&word(data,r+64)===crc(data.subarray(0,data.length-4)),'extension mismatch');
   return issue(data);
  };
  const nativeRestore=(data,allow=0)=>buf(data,(p,n)=>e.pp_d2_t18_checkpoint_restore(p,n,allow));
  const restore=async(token,allow=false)=>{fail(issued.has(token),'unissued host checkpoint');const data=token.data.slice(),sha=token.sha,legacy=token.legacy;
   fail(sha===hex(await digest(data))&&legacy===(data.length===e.pp_web_on_save_size())&&(!legacy||allow),'host ownership, kind or legacy approval mismatch');
   const got=nativeRestore(data,+allow);fail(got===(legacy?2:1),'native restore refused');return got;
  };
  const g={e,cap,save,nativeRestore,restore,count:()=>e.pp_d2_t18_spi_count(),tick:us=>e.pp_web_on_run(us),free:()=>new Uint8Array(e.memory.buffer).fill(0)};
  guests.push(g);return g;
 };
 const compare=(actual,previous,e)=>{const x=actual.raw,y=previous.raw,regs=e.tg18_d2_checkpoint_register_offset(),count=e.tg18_d2_checkpoint_register_count_offset();
  fail(x.length===y.length&&eq(actual.frame,previous.frame)&&!eq(x,y)&&count===regs+2048,'quiet fixed comparison layout');
  const map=b=>{const m=new Map();for(let i=0;i<256;i++){const a=word(b,regs+8*i),v=word(b,regs+8*i+4);if(a!==1)m.set(a,v);}return m;};
  const old=map(y),fresh=map(x);for(const a of [0xd0100030,0xd0100034,0xd0100038,0xd03001fc]){fail(!old.has(a)&&fresh.get(a)===0,'unexpected new native register');fresh.delete(a);}
  fail(old.size===fresh.size&&[...old].every(([a,v])=>fresh.get(a)===v)&&word(x,count)-word(y,count)===4&&eq(x.subarray(0,regs),y.subarray(0,regs))&&eq(x.subarray(count+4),y.subarray(count+4)),'unexpected native state difference');
  let changes=0;for(let i=0;i<x.length;i++)changes+=x[i]!==y[i];fail(changes===14,'raw difference beyond known 14 bytes');return changes;
 };
 const words=g=>{const raw=g.cap().raw,off=raw.length-0x800000-0x20000+0x100;return Array.from({length:11},(_,i)=>word(raw,off+4*i));};
 try{
  const a=await open(),baseState=a.cap(),base=await a.save();fail(a.count()===0,'initial FIFO');
  a.tick(100);const pendingState=a.cap(),pending=await a.save(),r=pending.data.length-T;fail(a.count()===1&&word(pending.data,r+20)===1,'native FIFO pending');
  const target=await open();await target.restore(pending);fail(target.count()===1,'restore FIFO');compare(target.cap(),pendingState,target.e);
  const snapshot=await target.save(),baseSha=base.sha;
  const corrupt=pending.data.slice();corrupt[corrupt.length-1]^=1;
  const invalid=[
   [pending.data.slice(0,-1),0],[join(pending.data,0),0],[edit(pending.data,r,new TextEncoder().encode('BADMAGIC')),0],
   [edit(pending.data,r+8,u32(2)),0],[edit(pending.data,r+12,u32(67)),0],[edit(pending.data,r+16,u32(r+1)),0],
   [edit(pending.data,r+20,u32(9)),0],[edit(pending.data,r+25,Uint8Array.of(0x7f)),0],[edit(pending.data,r+32,Uint8Array.of(pending.data[r+32]^1)),0],
   [edit(pending.data,0,u32(0)),0],[edit(pending.data,4,u32(2)),0],[edit(pending.data,8,u32(0)),0],
   [edit(pending.data,r-1,Uint8Array.of(0xff)),0],[corrupt,0],[pending.data,2],[base.data.slice(0,-T),0],[base.data.slice(0,-T),1],
  ];
  for(const [bad,opt] of invalid){fail(target.nativeRestore(bad,opt)===0&&target.count()===1,'malformed native accepted');fail((await target.save()).sha===snapshot.sha&&base.sha===baseSha,'malformed mutated prior state');}
  let hostRejections=0;const altered=edit(pending.data,r-0x800000-0x20000+0x100,Uint8Array.of(0x77));for(const t of [{...pending,data:altered},{...pending,data:altered,sha:hex(await digest(altered))},{...pending,legacy:true}]){

   try{await target.restore(t);}catch{hostRejections++;}fail((await target.save()).sha===snapshot.sha,'host rejection mutated state');
  }
  // A caller-mutated *issued* token also fails its immutable SHA binding.
  const corruptOwned=await target.save();corruptOwned.data[0]^=1;try{await target.restore(corruptOwned);}catch{hostRejections++;}fail((await target.save()).sha===snapshot.sha&&hostRejections===4,'host checks');
  const expected=[0x40d0,0x4010,0,0,1,4,0,0,0,0x40d0,0];a.tick(5000);target.tick(5000);
  fail(eq(words(a),expected)&&eq(words(target),expected)&&a.count()===0&&target.count()===0,'actual native continuation failed');
  const state=a.cap(),terminalOwned=await a.save(),displaced=await target.save(),rawChanges=compare(target.cap(),state,target.e);
  fail(word(state.raw,12+15*4)===terminal,'native PC mismatch');
  const rolled=await open();await rolled.restore(base);compare(rolled.cap(),baseState,rolled.e);
  const retained=await open();await retained.restore(terminalOwned);compare(retained.cap(),state,retained.e);
  fail((await target.save()).sha===displaced.sha&&hex(await digest(base.data))===baseSha,'displaced or baseline changed');
  const legacy=await open(),legacyData=pending.data.slice(0,-T),legacyToken=await issue(legacyData,true);
  let refused=false;try{await legacy.restore(legacyToken);}catch{refused=true;}fail(refused&&await legacy.restore(legacyToken,true)===2&&legacy.count()===0,'legacy caveat');
  legacy.tick(5000);const legacyExpected=expected.slice();legacyExpected[4]=0;legacyExpected[5]=0;fail(eq(words(legacy),legacyExpected),'legacy defect reproduction changed');
  const foreign=rom.slice();foreign[foreign.length-1]=1;const wrong=await open(foreign),wrongBaseline=wrong.cap(),ptr=wrong.e.pp_d2_t18_test_alloc(pending.data.length);
  try{fail(wrong.e.pp_d2_t18_checkpoint_size()===0&&wrong.e.pp_d2_t18_checkpoint_capture(ptr,pending.data.length)===0&&wrong.nativeRestore(pending.data)===0&&eq(wrong.cap().raw,wrongBaseline.raw)&&eq(wrong.cap().frame,wrongBaseline.frame),'foreign image admitted or mutated');}finally{wrong.e.pp_d2_t18_test_free(ptr);foreign.fill(0);}
  return {stamp:'SYNTHETIC TEST ONLY',foreignRejected:true,actualNativeContinuation:true,nativeReadback:words(target),nativeTerminalPc:terminal,malformedRejected:invalid.length,hostRejections,legacyUnknown:true,rawChanges,exactGuestCpuRamFlashLcd:true,stockVerified:false,unlocks:false};
 }finally{guests.forEach(g=>g.free());rom.fill(0);wasm.fill(0);}
}
