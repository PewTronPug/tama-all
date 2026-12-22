// Generated original Smart native CPU SPU output, not a microphone receiver.
const eq=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const digest=async x=>new Uint8Array(await crypto.subtle.digest('SHA-256',x));
const hex=x=>Array.from(x,v=>v.toString(16).padStart(2,'0')).join('');
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const allowed=new Set(['environ_get','environ_sizes_get','fd_close','fd_prestat_get','fd_prestat_dir_name','fd_seek','fd_write','proc_exit']);
const SIZE=0x1000000;
export async function run(pin){
 const binary=new Uint8Array(await(await fetch('/candidate.wasm')).arrayBuffer());
 check(hex(await digest(binary))===pin,'candidate SHA mismatch');const mod=await WebAssembly.compile(binary);
 check(WebAssembly.Module.imports(mod).every(x=>x.module==='wasi_snapshot_preview1'&&x.kind==='function'&&allowed.has(x.name)),'unexpected native imports');
 check(WebAssembly.Module.exports(mod).every(x=>x.name==='memory'||x.name==='_initialize'||x.name.startsWith('d2_speaker_')),'unexpected native exports or input bridge');
 const active=new Set(),issued=new WeakSet();
 const open=async lane=>{let instance;const wasi=Object.fromEntries([...allowed].map(n=>[n,()=>8]));wasi.environ_get=()=>0;wasi.environ_sizes_get=(a,b)=>{const v=new DataView(instance.exports.memory.buffer);v.setUint32(a,0,true);v.setUint32(b,0,true);return 0;};wasi.proc_exit=()=>{throw Error('native exit');};
  instance=await WebAssembly.instantiate(mod,{wasi_snapshot_preview1:wasi});const e=instance.exports;e._initialize();check(e.d2_speaker_open(lane)===1,'fixed generated boot');
  const view=(p,n)=>new Uint8Array(e.memory.buffer,p,n);
  const close=()=>{if(active.delete(g)){e.d2_speaker_close();new Uint8Array(e.memory.buffer).fill(0);}};
  const drain=()=>{const out=[];for(let n=e.d2_speaker_drain();n;n=e.d2_speaker_drain()){check(n<=4096,'PCM count');out.push(...new Int16Array(e.memory.buffer,e.d2_speaker_pcm(),n).slice());}check(e.d2_speaker_pending()===0,'host PCM pending');return out;};
  const run=()=>{check(e.d2_speaker_run(100)===1,'native tick');return drain();};
  const capture=()=>{const n=e.d2_speaker_rtc();check(n&&e.d2_speaker_card_absent()===1&&!e.d2_speaker_nor_phase(),'certified snapshot refused');const raw=view(e.d2_speaker_rtc_slot(),n).slice(),nor=view(e.d2_speaker_nor(),SIZE).slice(),p=e.d2_speaker_frame(),frame=p?view(p,32768).slice():null;return {lane,raw,nor,frame,cycles:String(e.d2_speaker_cycles())};};
  const token=async()=>{const s=capture(),t=Object.freeze({...s,sha:hex(await digest(s.raw)),norSha:hex(await digest(s.nor))});issued.add(t);return t;};
  const same=(a,b)=>a.lane===b.lane&&a.cycles===b.cycles&&eq(a.raw,b.raw)&&eq(a.nor,b.nor)&&Boolean(a.frame)===Boolean(b.frame)&&(!a.frame||eq(a.frame,b.frame));
  const directRestore=raw=>{view(e.d2_speaker_rtc_slot(),raw.length).set(raw);return e.d2_speaker_restore(raw.length);};
  const restore=async t=>{check(issued.has(t)&&t.lane===lane&&t.sha===hex(await digest(t.raw))&&t.norSha===hex(await digest(t.nor)),'unissued/wrong generated lane token');check(directRestore(t.raw)===1&&same(capture(),t),'native restore mismatch');};
  const freshRaw=()=>{const n=e.d2_speaker_fresh_raw();check(n,'raw fresh probe');return view(e.d2_speaker_rtc_slot(),n).slice();};
  const g={e,lane,run,drain,capture,token,restore,directRestore,freshRaw,same,close};active.add(g);return g;
 };
 const words=s=>{const d=new DataView(s.raw.buffer,s.raw.byteOffset,s.raw.byteLength);check(d.getUint32(0,true)===0x31544352&&d.getUint32(24,true)===0x32545353,'RTC/SST2 format');return Array.from({length:4},(_,i)=>d.getUint16(32+2*(0x800+i),true));};
 const states=[],reports=[];
 try{
  for(const lane of [0,1]){
   const a=await open(lane),initial=a.run(),base=await a.token(),rev=a.e.d2_speaker_nor_revision();check(initial.every(x=>x===0)&&eq(words(base),[0x7000,0,0,0])&&a.e.d2_speaker_status()===0,'baseline');
   check(a.e.d2_speaker_keys(16)===1&&a.e.d2_speaker_run(100)===1&&a.e.d2_speaker_pending()>0&&a.e.d2_speaker_rtc()===0,'pending host audio guard');
   const first=a.drain();check(a.e.d2_speaker_status()===1,'native speaker active');
   check(a.e.d2_speaker_keys(0)===1,'release');const second=a.run(),mid=await a.token();check(eq(words(mid),[0x7000,1,0,0])&&(first.some(Boolean)||second.some(Boolean)),'native PCM and RAM');
   const fresh=await open(lane);await fresh.restore(mid);
   const samples=[],counts=[];for(let i=0;i<8;i++){const x=a.run(),y=fresh.run();check(eq(x,y)&&x.some(Boolean),'actual restored native PCM continuation');samples.push(...x);counts.push(x.length);}
   check(a.same(a.capture(),fresh.capture())&&Math.min(...samples)<0&&Math.max(...samples)>0,'active native state');
   for(const g of [a,fresh])check(g.e.d2_speaker_keys(16)===1,'stop button');
   check(eq(a.run(),fresh.run()),'native stop continuation');for(const g of [a,fresh])check(g.e.d2_speaker_keys(0)===1,'release');
   const x=a.run(),y=fresh.run();check(eq(x,y)&&x.every(z=>z===0)&&a.e.d2_speaker_status()===0,'stop silence');
   const end=await a.token();check(a.same(end,fresh.capture())&&eq(words(end),[0x7000,1,0,0x7000])&&eq(base.nor,mid.nor)&&eq(base.nor,end.nor)&&a.e.d2_speaker_nor_revision()===rev&&a.e.d2_speaker_pc()===a.e.d2_speaker_terminal(),'terminal native state');
   const rolled=await open(lane);await rolled.restore(base);const retained=await open(lane);await retained.restore(end);check(rolled.same(rolled.capture(),base)&&retained.same(retained.capture(),end),'rollback');
   const cancel=await open(lane);cancel.run();cancel.e.d2_speaker_keys(16);cancel.e.d2_speaker_run(100);check(cancel.e.d2_speaker_pending()>0&&cancel.e.d2_speaker_rtc()===0,'cancel guard');cancel.close();const reset=await open(lane);await reset.restore(base);
   states.push([base,mid,end]);reports.push({lane,baselineCycles:base.cycles,midCycles:mid.cycles,terminalCycles:end.cycles,nativePC:a.e.d2_speaker_pc(),pcmCount:samples.length,counts,min:Math.min(...samples),max:Math.max(...samples),pcmSha:hex(await digest(new Uint8Array(Int16Array.from(samples).buffer))),nativeRAM:words(end),lcdCompared:Boolean(base.frame&&end.frame),exactNativeContinuation:true,rollbackExact:true});
   for(const g of [a,fresh,rolled,retained,reset])g.close();
  }
  check(reports[0].pcmSha!==reports[1].pcmSha,'distinct generated waveforms');
  let foreign=0;for(const lane of [0,1])for(let stage=0;stage<3;stage++){const g=await open(lane);try{const before=g.freshRaw();check(g.directRestore(states[1-lane][stage].raw)===0&&g.e.d2_speaker_cycles()===0n&&g.e.d2_speaker_status()===0&&eq(g.freshRaw(),before),'foreign direct raw changed native state');await g.restore(states[lane][stage]);foreign++;}finally{g.close();}}
  return {stamp:'SYNTHETIC TEST ONLY',reports,foreignRejected:foreign,microphoneIngress:false,stockVerified:false,unlocks:false};
 }finally{for(const g of active)g.close();binary.fill(0);}
}
