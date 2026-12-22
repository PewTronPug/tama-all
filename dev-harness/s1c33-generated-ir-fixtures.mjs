// Synthetic program only: original S1C33 instruction decoder, no retail ROM
// code, menu, save offsets or item identifiers. Used exclusively in tests.
function bank(code){
 const b=new Uint8Array(0x400000),v=new DataView(b.buffer);v.setUint32(0,0x00c00400,true);code.forEach((op,i)=>v.setUint16(0x400+i*2,op,true));return b;
}
function imm(r,n){return [0xc000|((n>>>19)&0x1fff),0xc000|((n>>>6)&0x1fff),0x6c00|((n&63)<<4)|r];}
function small(r,n){return 0x6c00|(n<<4)|r;}
function store(base,r,offset){return [0xc000|offset,0x3400|(base<<4)|r];}
function load(base,r,offset){return [0xc000|offset,0x2400|(base<<4)|r];}
export function generatedOriginalIdEchoFirmware(){
 // Set receiver divisor and trigger; poll RX-ready; read and echo exactly one
 // opaque byte, then return to polling. No save/flash mutation.
 const code=[...imm(1,0x300b10),small(2,4),...store(1,2,6),small(2,0),...store(1,2,7),small(2,1),...store(1,2,5)];
 const loop=code.length;code.push(...load(1,3,2),0x7000|(1<<4)|3); // and r3,1
 code.push(0x1800|((loop-code.length)&255)); // jreq loop
 code.push(...load(1,4,1),...store(1,4,0));
 code.push(0x1e00|((loop-code.length)&255));
 return bank(code);
}
export function generatedPlusColorGpioPollingFirmware(){
 // GPIO reads are issued by actual original emulated CPU, not direct JS MMIO.
 const code=imm(1,0x300380),loop=code.length;code.push(0x2400|(1<<4)|2);code.push(0x1e00|((loop-code.length)&255));return bank(code);
}
export function generatedPsPierceReadFirmware(){
 // Generated input-gated SIO read. No actual P's/Deco Pierce content,
 // firmware-specific save offsets, proprietary handshake, or write command.
 const b=new Uint8Array(0x800000),v=new DataView(b.buffer);v.setUint32(0x400000,0x02000400,true);
 const code=[...imm(1,0x30038c),...imm(2,0x301704),...imm(3,0x301700),...imm(4,0x300380),small(5,16),...store(1,5,0)];
 const wait=code.length;code.push(...load(4,6,0),0x7000|(1<<4)|6);code.push(0x1a00|((wait-code.length)&255)); // jrne: A not pressed
 code.push(small(5,0),...store(1,5,0));
 for(const byte of [3,0,0,7,0])code.push(small(5,byte),0x3c00|(2<<4)|5);
 code.push(0x3000|(3<<4)|6,small(5,16),...store(1,5,0));
 const release=code.length;code.push(...load(4,6,0),0x7000|(1<<4)|6);code.push(0x1800|((release-code.length)&255));code.push(0x1e00|((wait-code.length)&255));
 code.forEach((op,i)=>v.setUint16(0x400+i*2,op,true));return b;
}
