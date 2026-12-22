// Fixed generated T18 real native SPI stub capacity under separate WASM guests.
const eq=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const digest=async x=>new Uint8Array(await crypto.subtle.digest('SHA-256',x));
const hex=x=>Array.from(x,v=>v.toString(16).padStart(2,'0')).join('');
const fail=(ok,msg)=>{if(!ok)throw Error(msg);};
const bytes=async path=>new Uint8Array(await(await fetch(path)).arrayBuffer());
const word=(b,o)=>new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(o,true);
const T=68;
export async function run({firmwareSha,wasmSha,terminal}){
 const [rom,wasm]=await Promise.all([bytes('/generated.bin'),bytes('/candidate.wasm')]);
 fail(rom.length===0x800000&&hex(await digest(rom))===firmwareSha&&hex(await digest(wasm))===wasmSha,'generated identity mismatch');
 const mod=await WebAssembly.compile(wasm);fail(WebAssembly.Module.imports(mod).length===0,'unexpected imports');
 const issued=new WeakSet();
 const issue=async(data,legacy=false)=>{const token=Object.freeze({data,sha:hex(await digest(data)),legacy});issued.add(token);return token;};
 const open=async()=>{const {exports:e}=await WebAssembly.instantiate(mod);e._initialize();
  const local=(p,n)=>new Uint8Array(e.memory.buffer,p,n);
  const buf=(data,fn)=>{const p=e.pp_d2_t18_test_alloc(data.length);fail(!!p,'allocation');try{local(p,data.length).set(data);return fn(p,data.length);}finally{e.pp_d2_t18_test_free(p);}};
  const output=(size,fn)=>{const p=e.pp_d2_t18_test_alloc(size);fail(!!p,'allocation');try{fn(p,size);return local(p,size).slice();}finally{e.pp_d2_t18_test_free(p);}};
  fail(buf(rom,(p,n)=>e.pp_web_on_open(p,n))===1,'boot');e.pp_web_on_buttons(0);
  const cap=()=>({raw:output(e.pp_web_on_save_size(),p=>e.pp_web_on_save(p)),frame:output(128*128*4,p=>e.pp_web_on_frame(p))});
  const save=async()=>{const data=output(e.pp_d2_t18_checkpoint_size(),(p,n)=>fail(e.pp_d2_t18_checkpoint_capture(p,n)===1,'capture'));const r=data.length-T;
   fail(eq(data.subarray(0,r),cap().raw)&&word(data,r+20)===e.pp_d2_t18_spi_count()&&hex(data.subarray(r+32,r+64))===firmwareSha,'extension mismatch');return issue(data);
  };
  const restore=async(token,allow=false)=>{fail(issued.has(token),'unissued checkpoint');const data=token.data.slice();fail(token.sha===hex(await digest(data))&&(token.legacy===(data.length===e.pp_web_on_save_size()))&&(!token.legacy||allow),'host ownership');
   const got=buf(data,(p,n)=>e.pp_d2_t18_checkpoint_restore(p,n,+allow));fail(got===(token.legacy?2:1),'native restore refused');return got;
  };
  return {e,cap,save,restore,count:()=>e.pp_d2_t18_spi_count(),advance:()=>{for(const mask of [1,0]){e.pp_web_on_buttons(mask);e.pp_web_on_run(50);}},free:()=>new Uint8Array(e.memory.buffer).fill(0)};
 };
 const compare=(actual,previous,e)=>{const x=actual.raw,y=previous.raw,regs=e.tg18_d2_checkpoint_register_offset(),count=e.tg18_d2_checkpoint_register_count_offset();
  fail(x.length===y.length&&eq(actual.frame,previous.frame)&&!eq(x,y)&&count===regs+2048,'comparison layout');
  const map=b=>{const m=new Map();for(let i=0;i<256;i++){const a=word(b,regs+8*i),v=word(b,regs+8*i+4);if(a!==1)m.set(a,v);}return m;};
  const old=map(y),fresh=map(x);for(const a of [0xd0100030,0xd0100034,0xd0100038,0xd03001fc]){fail(!old.has(a)&&fresh.get(a)===0,'unexpected new register');fresh.delete(a);}
  fail(old.size===fresh.size&&[...old].every(([a,v])=>fresh.get(a)===v)&&word(x,count)-word(y,count)===4&&eq(x.subarray(0,regs),y.subarray(0,regs))&&eq(x.subarray(count+4),y.subarray(count+4)),'unexpected native state difference');
  let changes=0;for(let i=0;i<x.length;i++)changes+=x[i]!==y[i];fail(changes===14,'raw difference beyond known 14 bytes');
 };
 const rows=g=>{const raw=g.cap().raw,off=raw.length-0x800000-0x20000+0x100;return Array.from({length:51},(_,i)=>word(raw,off+4*i));};
 const expected=Array.from({length:17},(_,i)=>i<9?Math.min(i+1,8):16-i),words=expected.flatMap((n,i)=>[Math.min(n,7),n?4:0,i<9?0x40+i:0]);
 const a=await open();
 try{
  a.e.pp_web_on_run(50);const baseline=await a.save(),baseState=a.cap(),cases=[],legacy=new Set();fail(a.count()===0,'initial');
  for(let i=0;i<expected.length;i++){
   const before=a.count(),cp=await a.save(),control=a.cap(),b=await open();
   try{
    await b.restore(cp);fail(b.count()===before,'pending count');compare(b.cap(),control,b.e);
    a.advance();b.advance();fail(a.count()===expected[i]&&b.count()===expected[i]&&eq(rows(a).slice(0,3*(i+1)),words.slice(0,3*(i+1)))&&eq(rows(a),rows(b)),'native progression '+i);
    compare(b.cap(),a.cap(),b.e);cases.push([before,expected[i]]);
   }finally{b.free();}
   if(!legacy.has(before)){const l=await open();try{
    const old=await issue(cp.data.slice(0,-T),true);let denied=false;try{await l.restore(old);}catch{denied=true;}fail(denied&&await l.restore(old,true)===2&&l.count()===0,'legacy unknown');legacy.add(before);
   }finally{l.free();}}
  }
  const final=a.cap(),displaced=await a.save();fail(eq(rows(a),words)&&word(final.raw,12+15*4)===terminal,'native terminal');
  const rolled=await open();try{await rolled.restore(baseline);compare(rolled.cap(),baseState,rolled.e);}finally{rolled.free();}
  const retained=await open();try{await retained.restore(displaced);compare(retained.cap(),final,retained.e);}finally{retained.free();}
  fail((await a.save()).sha===displaced.sha&&legacy.size===9,'prior state');
  return {stamp:'SYNTHETIC TEST ONLY',nativeCases:cases.length,legacyCases:legacy.size,counts:cases,nativeTerminalPc:terminal,rollbackExact:true,stockVerified:false,unlocks:false};
 }finally{a.free();rom.fill(0);wasm.fill(0);}
}
