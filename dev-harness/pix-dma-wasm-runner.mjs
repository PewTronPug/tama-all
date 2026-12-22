// SYNTHETIC TEST ONLY. Testing archived byte movement, not camera, QR or Pix Party.
const pinnedSha256='1c1539cfdfc6c7a12de3733a0fac7c1969d0c291fc9a886e24125ff1fa02af55';
const abi=['ci_dma:function','context:global','memory:memory','registers:global'];
export async function runArchivedPixDmaWasmFixture(bytes){
 if(!(bytes instanceof Uint8Array)||!bytes.byteLength||bytes.byteLength>1048576)
  throw new TypeError('Expected the separately built original Pix DMA fixture WASM.');
 const fixture=new Uint8Array(bytes);
 const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',fixture));
 if(Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('')!==pinnedSha256)
  throw Error('Pix DMA fixture SHA-256 does not match the pinned build.');
 const module=await WebAssembly.compile(fixture);
 if(WebAssembly.Module.imports(module).length!==0)throw Error('Pix DMA fixture has unexpected imports.');
 const actual=WebAssembly.Module.exports(module).map(x=>x.name+':'+x.kind).sort();
 if(actual.join(',')!==abi.join(','))throw Error('Pix DMA fixture has unexpected exports.');
 const x=(await WebAssembly.instantiate(module,{})).exports;
 const mem=new Uint8Array(x.memory.buffer), d=new DataView(x.memory.buffer);
 const ctx=0x100, regs=0x1000, src=0x3000, dst=0x10000, room=0x20000;
 const base=0x18000000, limit=base+room, n=3072;
 const sequence=Uint8Array.from({length:n},(_,i)=>(i*57+Math.floor(i/256)*11)&0xff);
 const write=(ptr,v)=>d.setUint32(ptr,v,true);
 const need=(b,label)=>{if(!b)throw Error('Pix DMA fixture assertion failed: '+label);};
 let checks=0;
 function test({c=ctx,r=regs,mode=0,busy=3,address=base+0x321,length=n,expected=0}){
  mem.fill(0);
  mem.fill(0xfe,dst-1,dst+room+1);
  mem.set(sequence,src);
  x.context.value=c; x.registers.value=r;
  write(ctx+116,dst);
  if(r){write(r,mode);write(r+4360,0xa4|(busy&1));write(r+4376,0xc4|((busy>>1)&1));write(r+4368,address);write(r+4372,length);}
  const before=mem.slice();
  need(x.ci_dma(src)===expected,'return code');
  if(expected){
   const at=dst+address-base;
   before.set(sequence,at);
   before[regs+4360]&=0xfe;
   before[regs+4376]&=0xfe;
  }
  need(mem.every((v,i)=>v===before[i]),'entire memory: exact source, SRAM, guards and flags');
  checks++;
 }
 test({c:0});
 // No explicit g7 null guard in original code: zero-initialized MMIO at
 // address zero is inactive in this generated case, not a null-safety claim.
 test({r:0});
 for(const mode of [0,0x8000]){
  for(let busy=0;busy<4;busy++)
   test({mode,busy,expected:mode?Number(busy===3):Number(busy!==0)});
 }
 for(const address of [base-1,limit-n+1,limit,0xffffffff])test({address});
 for(const length of [0,n-1,n+1,0xffffffff])test({length});
 test({address:base,expected:1});
 test({address:limit-n,expected:1});
 return Object.freeze({stamp:'SYNTHETIC TEST ONLY',model:'pix',passed:true,checks,bytesCopied:n,stockVerified:false,opticalScanStateConfirmed:false,pixPartyVerified:false,unlocks:false});
}
