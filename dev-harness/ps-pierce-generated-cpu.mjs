// P's ONLY, generated actual S1C33 native read-only removable slot.
// Standard SPI read/fast read/JEDEC/status commands, never real media input,
// IR, owner-name/usage writes, or a retail Pierce unlock.
import {nativeByteLength} from './native-byte-length.mjs';
import {PS_STOCK_PIN} from './ps-pierce-stock-readonly.mjs';
const ROM=0x800000,MEDIA=0x40000,START=0x400,RAM=0x800,SLOT_ID=0x123412,STATUS=0x1c;
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const eq=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
function program(fault){
 const f=new Uint8Array(ROM),v=new DataView(f.buffer),code=[];
 v.setUint32(0x400000,0x02000400,true);
 const imm=(r,x)=>code.push(0xc000|((x>>>19)&0x1fff),0xc000|((x>>>6)&0x1fff),0x6c00|((x&63)<<4)|r);
 const byteStore=(a,r)=>code.push(0x3400|(a<<4)|r),byteLoad=(a,r)=>code.push(0x2400|(a<<4)|r);
 // Native calendar initialization; no host state write or probe.
 imm(1,0x301900);imm(2,0);byteStore(1,2);
 code.push(0x6c02,0xc008,0x3412,0xc00c,0x3412,0x6c12,0xc01c,0x3412,0xc020,0x3412);
 imm(1,0x30038c);imm(2,0x301704);imm(3,0x301700);imm(4,0x300380);imm(5,16);byteStore(1,5);
 // Original native active-low A button, wait with CS high before mounting.
 const idle=code.length;byteLoad(4,6);code.push(0x7016,0x1afe);
 imm(7,RAM);
 const select=(v)=>{imm(5,v);byteStore(1,5);};
 const tx=(b)=>{imm(5,b);code.push(0x3c25);};
 const rx=()=>{code.push(0x3036,0x3576);}; // word RX, post-increment byte store to actual guest RAM
 const command=(cmd,n)=>{select(0);for(const b of cmd)tx(b);for(let i=0;i<n;i++){tx(0);rx();}select(16);};
 if(fault==='write'){select(0);tx(6);}
 else if(fault==='cancel'){select(0);for(const b of [3,0,0,7,0])tx(b);} // unread pending response, controlled discard
 else if(fault==='bounds'){select(0);for(const b of [3,4,0,0])tx(b);}
 else {
  command([0x9f],3);command([5],1);
  command([3,0,0,0xf8],16); // across 256-byte page
  command([0x0b,0,0x0f,0xf8,0],16); // fast read across 4 KiB sector, actual dummy byte
  command([3,3,0xff,0xf0],16); // last 16 bytes of exact 256 KiB medium
 }
 const terminal=0x02000000+START+code.length*2;
 code.push(0x1e00);code.forEach((x,i)=>v.setUint16(START+i*2,x,true));
 return {f,idle:0x02000000+START+idle*2,terminal};
}
function cardBytes(){const m=new Uint8Array(MEDIA);for(let i=0;i<MEDIA;i++)m[i]=(i*37+Math.floor(i/256)*13+Math.floor(i/4096)*7+19)&255;return m;}
function strict(input){if(!input||Reflect.ownKeys(input).some(k=>!['binary','fault'].includes(k))||!Object.hasOwn(input,'binary'))throw Error('Only fixed generated original P’s card diagnostic.');const d=Object.getOwnPropertyDescriptors(input);if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Generated P’s diagnostic values only.');return {binary:d.binary.value,fault:d.fault?.value??'none'};}
export async function proveGeneratedPsPierceCpu(input={}){
 const {binary,fault}=strict(input);
 if(!['none','cancel','write','bounds'].includes(fault)||nativeByteLength(binary)<1||nativeByteLength(binary)>1024*1024)throw Error('Require pinned generated P’s read-only hardware route.');
 const wasm=new Uint8Array(binary),{f:rom,idle,terminal}=program(fault),media=cardBytes(),snapshots=[],guests=new Set();
 const need=(b,msg)=>{if(!b)throw Error(msg);};
 const view=(e,p,n)=>new Uint8Array(e.memory.buffer,p,n);
 const close=e=>{if(e&&guests.has(e)){guests.delete(e);new Uint8Array(e.memory.buffer).fill(0);}};
 try{
  need(await sha(wasm)===PS_STOCK_PIN,'Wrong pinned P’s original read-only runtime.');
  const romSha=await sha(rom),romDigest=Uint8Array.from(romSha.match(/../g),x=>parseInt(x,16)),module=await WebAssembly.compile(wasm);
  need(!WebAssembly.Module.imports(module).length,'Unexpected P’s native runtime imports.');
  async function open(){const {exports:e}=await WebAssembly.instantiate(module);guests.add(e);e._initialize();
   view(e,e.color_rom(),ROM).set(rom);view(e,e.color_digest(),32).set(romDigest);need(e.ps_stock_open()===1,'P’s generated CPU boot refused.');return e;}
  function snap(e){
   const n=e.ps_stock_save();need(n>64,'Native P’s detached checkpoint refused.');
   const raw=view(e,e.color_blob(),n).slice(),lcd=view(e,e.color_frame(),65536).slice(),v=new DataView(raw.buffer);
   need(String.fromCharCode(...raw.subarray(0,4))==='CCP1'&&v.getUint32(8,true)===13&&v.getUint32(12,true)===ROM&&v.getUint32(16,true)===98064&&v.getUint32(20,true)===0&&v.getUint32(24,true)===0,'P’s native CCP1 header or internal NOR changed.');
   const p={raw,lcd,cycles:String(e.color_cycles()),pc:v.getUint32(148,true),cursor:v.getUint32(88,true),received:[...raw.subarray(8648,8700)]};snapshots.push(p);return p;
  }
  async function fresh(p){const e=await open();view(e,e.color_blob(),p.raw.length).set(p.raw);need(e.ps_stock_restore(p.raw.length)===1,'Native P’s fresh checkpoint restore refused.');
   const q=snap(e);need(eq(q.raw,p.raw)&&eq(q.lcd,p.lcd)&&q.cycles===p.cycles&&q.pc===p.pc&&q.cursor===p.cursor&&eq(q.received,p.received),'P’s native fresh checkpoint/LCD/CPU differs.');return e;}
  const e=await open();need(e.ps_stock_tick(20)===1,'Generated native P’s calendar init failed.');
  const base=snap(e);need(base.received.every(x=>x===0)&&base.pc>=idle&&base.pc<idle+6,'Native P’s baseline SRAM/PC not quiet '+JSON.stringify({pc:base.pc,idle}));
  const ptr=e.ps_stock_media_input();need(ptr,'Generated P’s card media unavailable.');view(e,ptr,MEDIA).set(media);
  need(e.ps_stock_mount(SLOT_ID,STATUS)===1&&!e.ps_stock_mount(SLOT_ID,STATUS)&&!e.ps_stock_media_input()&&!e.ps_stock_save(),'Generated native P’s slot admission or occupied guard.');
  e.color_keys(1);const ran=e.ps_stock_tick(2000);
  if(fault!=='none'){
   const flags=e.ps_stock_flags();
   need(fault==='cancel'?ran===1&&(flags&7)===7&&e.ps_stock_offered()===1&&e.ps_stock_received()===0:ran===0&&(flags&8)!==0,'Expected native generated fault or unread pending response; got '+JSON.stringify({flags,ran}));
   need(eq(view(e,ptr,MEDIA),media)&&!e.ps_stock_save()&&!e.ps_stock_eject(),'Selected/faulted P’s card mutation/checkpoint/eject admitted.');
   close(e);const rollback=await fresh(base);close(rollback);
   return {model:'ps',stamp:'SYNTHETIC TEST ONLY',fault,baselineCycles:base.cycles,idlePC:base.pc,nativeFaultFlags:flags,refused:true,rollbackExact:true,stockVerified:false,unlocks:false};
  }
  need(ran===1,'Actual P’s native card CPU failed.');e.color_keys(0);need(e.ps_stock_tick(20)===1,'Native P’s release failed.');
  const reads=e.ps_stock_data_reads(),offered=e.ps_stock_offered(),consumed=e.ps_stock_received(),flags=e.ps_stock_flags();
  need(flags===49&&reads===48&&offered===52&&consumed===52,'Actual P’s native SIO reads mismatch '+JSON.stringify({flags,reads,offered,consumed}));
  need(eq(view(e,ptr,MEDIA),media)&&e.ps_stock_eject()===1&&!e.ps_stock_mount(SLOT_ID,STATUS)&&view(e,ptr,MEDIA).every(v=>v===0),'Native P’s card unchanged, clean eject or re-mount guard.');
  const end=snap(e),expected=[0x12,0x34,0x12,STATUS,...media.slice(0xf8,0x108),...media.slice(0xff8,0x1008),...media.slice(0x3fff0,0x40000)];
  need(eq(end.received,expected)&&end.pc===terminal&&end.cursor===RAM+52,'Actual P’s native CPU SRAM readback mismatch '+JSON.stringify({received:end.received,expected,cycles:end.cycles,pc:end.pc}));
  close(e);const after=await fresh(end),rolled=await fresh(base),retained=snap(after);
  need(eq(retained.raw,end.raw)&&eq(retained.lcd,end.lcd),'P’s displaced native checkpoint changed during rollback.');
  close(after);close(rolled);
  return {model:'ps',stamp:'SYNTHETIC TEST ONLY',fault,baselineCycles:base.cycles,terminalCycles:end.cycles,idlePC:base.pc,terminalPC:end.pc,
   nativeReadback:end.received,actualCpuCardRead:true,dataReads:reads,offered,consumed,internalNorUnchanged:true,cardBytesUnchanged:true,mediaWipedAfterEject:true,mediaWrites:0,exactFreshRestore:true,lcdExact:true,rollbackExact:true,displacedRetained:true,stockVerified:false,unlocks:false};
 }finally{for(const e of guests)close(e);for(const p of snapshots){p.raw.fill(0);p.lcd.fill(0);}wasm.fill(0);rom.fill(0);media.fill(0);}
}
