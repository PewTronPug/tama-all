// Actual generated u'nSP CPU SPI card reader on pinned original read-only
// Smart candidate. No stock firmware, usage writes, active pet or DLC claim.
import {nativeByteLength} from './native-byte-length.mjs';
import {instantiateSmartCardLab} from './smart-card-browser-runtime.mjs';
import {SMART_READONLY_STOCK_PIN} from './smart-stock-card-readonly.mjs';
const SIZE=16*1024*1024,START=0x9100,RAM=0x800;
const eq=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const header=new TextEncoder().encode('BANDAINTPD_0_0_0TAMASUMA_TIM0000');
function program(fault){
 const bank=new Uint8Array(SIZE),v=new DataView(bank.buffer),code=[];bank.set(new TextEncoder().encode('GP-SPIF-HEADER--'));v.setUint32(0x7c,START,true);
 // Original u'nSP interpreter encoding: MOV r, imm16; MOV r,[addr16];
 // store register via direct word address. Branch offsets are word-relative.
 const imm=(r,x)=>code.push(0x9000|(r<<9)|(4<<6)|(1<<3)|r,x);
 const read=(r,a)=>code.push(0x9000|(r<<9)|(4<<6)|(2<<3)|r,a);
 const store=(r,a)=>code.push(0xd000|(r<<9)|(4<<6)|(2<<3)|r,a);
 const write=(a,x)=>{imm(1,x);store(1,a);};
 const branch=(cond,target)=>{const next=code.length+1,rel=target-next;if(Math.abs(rel)>63)throw Error('Generated u’nSP branch out of range.');code.push((cond<<12)|(7<<9)|((rel<0?1:0)<<6)|Math.abs(rel));};
 const end=()=>branch(14,code.length);
 write(0x7871,0x1000); // original native CS high, empty quiet slot baseline
 const idle=code.length;read(2,0x7868);code.push(0xb000|(2<<9)|(1<<6)|4);branch(4,idle); // Home active-low
 const begin=()=>write(0x7871,0),close=()=>write(0x7871,0x1000);
 let at=RAM;
 const spi=(b,retain=false)=>{
  write(0x7942,b);
  const wait=code.length;read(2,0x7943);branch(5,wait); // native FIFO count >0
  read(3,0x7944);if(retain)store(3,at++);
 };
 if(fault==='write'){begin();spi(0x06);end();}
 else if(fault==='cancel'){begin();write(0x7942,0x03);end();}
 else {
  begin();spi(0x9f);for(let i=0;i<3;i++)spi(0,true);close();
  begin();spi(0x05);spi(0,true);close();
  begin();for(const b of [0x03,0,0,4])spi(b);for(let i=0;i<8;i++)spi(0,true);close();
  begin();for(const b of [0x13,0,0,0x0f,0xfc])spi(b);for(let i=0;i<8;i++)spi(0,true);close();
  end();
 }
 code.forEach((op,i)=>v.setUint16((START-0x9000+i)*2,op,true));return bank;
}
function generatedCard(size){
 const card=new Uint8Array(size);for(let i=0;i<card.length;i++)card[i]=(i*37+19)&255;
 card.set(header,0x10);return card;
}
function readWords(raw,count){
 // RTC1 24-byte header + SST2 8-byte header; generated data is in ram_lo.
 const v=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
 if(v.getUint32(0,true)!==0x31544352||v.getUint32(24,true)!==0x32545353)throw Error('Generated Smart native RTC/SST2 format mismatch.');
 return Array.from({length:count},(_,i)=>v.getUint16(32+(RAM+i)*2,true));
}
export async function proveGeneratedSmartCpuCard(input={}){
 if(!input||Reflect.ownKeys(input).some(k=>!['binary','fault','geometry'].includes(k))||!Object.hasOwn(input,'binary'))throw Error('Only fixed generated Smart software and diagnostic fault accepted.');
 const d=Object.getOwnPropertyDescriptors(input);if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Generated Smart diagnostic fields must be plain values.');
 const binary=d.binary.value,fault=d.fault?.value??'none',geometry=d.geometry?.value??0x20000;
 if(!['none','cancel','write'].includes(fault)||![0x20000,0x100000,0x200000].includes(geometry)||nativeByteLength(binary)<1||nativeByteLength(binary)>2*1024*1024)throw Error('Invalid generated Smart diagnostic.');
 const wasm=new Uint8Array(binary),firmware=program(fault),media=generatedCard(geometry),guests=[],snapshots=[];
 const expect=(ok,msg)=>{if(!ok)throw Error(msg);};
 const close=e=>{if(e&&guests.includes(e)){guests.splice(guests.indexOf(e),1);try{e.web_stock_card_discard();}finally{new Uint8Array(e.memory.buffer).fill(0);}}};
 const view=(e,p,n)=>new Uint8Array(e.memory.buffer,p,n);
 try{
  expect(await sha(wasm)===SMART_READONLY_STOCK_PIN,'Wrong isolated Smart card software fingerprint.');
  const module=await WebAssembly.compile(wasm);
  const open=async()=>{const {exports:e}=await instantiateSmartCardLab(module);guests.push(e);const p=e.web_reserve();expect(p,'Generated Smart CPU reserve unavailable.');view(e,p,firmware.length).set(firmware);expect(e.web_open(firmware.length)===1,'Generated Smart CPU boot refused.');return e;};
  const raw=e=>{const n=e.web_stock_card_rtc_snapshot(),p=e.web_stock_card_nor_snapshot();expect(n&&p,'Generated Smart quiet detached native paired checkpoint refused.');const pair={rtc:view(e,e.web_rtc_slot(),n).slice(),nor:view(e,p,SIZE).slice(),cycles:String(e.sm_cycles())};snapshots.push(pair);return pair;};
  const restore=async p=>{const e=await open();view(e,e.web_rtc_slot(),p.rtc.length).set(p.rtc);expect(e.web_stock_card_restore_once(p.rtc.length)===1,'Generated Smart native restore refused.');const actual=raw(e);expect(eq(actual.rtc,p.rtc)&&eq(actual.nor,p.nor)&&actual.cycles===p.cycles&&e.web_stock_card_flags()===0&&!e.web_stock_card_media()&&e.web_stock_card_mount(e.web_stock_card_revision(),geometry)===0,'Generated Smart fresh RTC/NOR rollback or remount guard mismatch.');return e;};
  const e=await open();expect(e.web_stock_card_run(100)===1,'Native Smart init did not advance.');expect(e.web_stock_card_flags()===0,'Generated native CPU did not deassert card CS.');
  const baseline=raw(e),before=e.web_flash_revision();
  expect(readWords(baseline.rtc,20).every(x=>x===0),'Generated Smart baseline RAM not empty.');
  const expected=[0xc8,0x40,geometry===0x20000?17:geometry===0x100000?20:21,0,...media.slice(4,12),...media.slice(0xffc,0x1004)];
  const ptr=e.web_stock_card_media();expect(ptr,'Generated Smart card input unavailable.');view(e,ptr,media.length).set(media);
  expect(e.web_stock_card_mount(e.web_stock_card_revision()+1,media.length)===0,'Stale Smart card revision accepted.');
  expect(e.web_stock_card_mount(e.web_stock_card_revision(),media.length)===1,'Generated Smart native mount refused.');
  expect(!e.web_stock_card_media()&&!e.web_stock_card_mount(e.web_stock_card_revision(),media.length),'Occupied Smart card replacement admitted.');
  expect(!e.web_stock_card_rtc_snapshot()&&!e.web_stock_card_nor_snapshot(),'Mounted Smart slot admitted native checkpoint.');
  e.web_stock_card_keys(16);const ran=e.web_stock_card_run(100);
  if(fault!=='none'){
   if(fault==='write')expect(ran===0&&e.web_stock_card_fault()===0x106,'Original guest write-enable was not quarantined.');
   else expect(ran===1&&(e.web_stock_card_flags()&6)===6,'Generated native partial CS/FIFO witness absent.');
   expect(!e.web_stock_card_eject(e.web_stock_card_revision())&&!e.web_stock_card_rtc_snapshot()&&!e.web_stock_card_nor_snapshot()&&!e.web_stock_card_writes()&&e.web_flash_revision()===before,'Interrupted native card admitted ejection/checkpoint or changed NOR.');
   close(e);const rolled=await restore(baseline);close(rolled);
   return {stamp:'SYNTHETIC TEST ONLY',model:'smart',fault,refused:true,baselineRollbackExact:true,stockVerified:false,unlocks:false};
  }
  expect(ran===1,'Generated Smart CPU card program failed.');e.web_stock_card_keys(0);expect(e.web_stock_card_run(100)===1,'Generated Smart release tick failed.');
  const reads=e.web_stock_card_reads(),flags=e.web_stock_card_flags();
  expect(flags===1&&reads===16&&!e.web_stock_card_writes()&&e.web_flash_revision()===before,'Native Smart CPU card read/CS/NOR counters mismatch: '+JSON.stringify({reads,flags,fault:e.web_stock_card_fault(),cycles:String(e.sm_cycles())}));
  expect(!e.web_stock_card_eject(e.web_stock_card_revision()-1)&&e.web_stock_card_eject(e.web_stock_card_revision())===1,'Native Smart quiet eject guard failed.');
  const terminal=raw(e),actual=readWords(terminal.rtc,expected.length);
  expect(eq(actual,expected)&&eq(terminal.nor,baseline.nor),'Actual Smart CPU SPI readback or NOR mismatch: '+JSON.stringify({actual,expected,cycles:terminal.cycles}));
  close(e);
  const after=await restore(terminal),rolled=await restore(baseline);const retained=raw(after);expect(eq(retained.rtc,terminal.rtc)&&eq(retained.nor,terminal.nor),'Generated Smart displaced read checkpoint changed during rollback.');
  close(after);close(rolled);
  return {stamp:'SYNTHETIC TEST ONLY',model:'smart',profile:'generated-native-readonly-card',actualCpuCardRead:true,geometry,reads,decoded:actual,baselineCycles:baseline.cycles,terminalCycles:terminal.cycles,norUnchanged:true,exactFreshRestore:true,rollbackExact:true,displacedRetained:true,noRemount:true,lcdCompared:false,stockVerified:false,unlocks:false};
 }finally{for(const e of [...guests])close(e);snapshots.forEach(p=>{p.rtc.fill(0);p.nor.fill(0);});wasm.fill(0);firmware.fill(0);media.fill(0);}
}
