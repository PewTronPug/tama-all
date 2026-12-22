// Generated cartridge chip component only. Never attached to a guest or retail pack.
export const PIERCE_FIXTURE_PIN='612c4535a278ec7f424ca2149233688030ab04c118d1d5782dabb3f4b23e9176';
const expected=a=>(a^(a>>8)^(a>>16)^0x53)&255;
const check=(b,msg)=>{if(!b)throw Error(msg);};
export async function runPierceGeneratedFixture(binary){
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',binary)),x=>x.toString(16).padStart(2,'0')).join('');check(sha===PIERCE_FIXTURE_PIN,'Exact generated chip software pin required');
 const mod=await WebAssembly.compile(binary);check(!WebAssembly.Module.imports(mod).length,'No native environment imports');
 const a=(await WebAssembly.instantiate(mod)).exports,b=(await WebAssembly.instantiate(mod)).exports;
 const send=(e,value)=>{for(let i=7;i>=0;i--)check(e.pierce_clock((value>>i)&1)===-1,'MISO not high-Z during command/address/dummy');};
 const recv=e=>{let r=0;for(let i=0;i<8;i++){const bit=e.pierce_clock(0);check(bit===0||bit===1,'Expected driven MISO');r=(r<<1)|bit;}return r;};
 const select=e=>check(e.pierce_select(1)===1,'Select refused'),end=e=>check(e.pierce_select(0)===1,'Clean de-select refused');
 const read=(e,address,fast=false)=>{select(e);send(e,fast?0x0b:0x03);for(const x of [address>>16,(address>>8)&255,address&255])send(e,x);if(fast)send(e,0);};
 check(a.pierce_status()===0&&a.pierce_clock(0)===-1&&!a.pierce_select(1),'No unpowered data');
 check(a.pierce_power(1)===1&&b.pierce_power(1)===1,'Independent power');
 select(a);send(a,0x9f);check([recv(a),recv(a),recv(a)].join(',')==='200,64,18','Documented GD25Q20C family ID');check(a.pierce_clock(0)===-1,'ID subset ends');end(a);
 select(a);send(a,0x05);check(recv(a)===0&&recv(a)===0,'Generated read-only idle status');end(a);
 read(a,0xff);read(b,0x12345,true);check(recv(a)===expected(0xff)&&recv(a)===expected(0x100),'Sequential read across data page');check(recv(b)===expected(0x12345)&&recv(b)===expected(0x12346),'Independent fast-read dummy boundary');end(a);end(b);
 read(a,0x3ffff);check(recv(a)===expected(0x3ffff),'Last documented address');check(a.pierce_clock(0)===-1&&a.pierce_status()===3,'No guessed capacity wrapping');check(!a.pierce_select(0),'Faulted transaction is not clean');
 check(a.pierce_power(0)&&a.pierce_power(1),'Power-cycle clears isolated fault');select(a);send(a,0x02);check(a.pierce_status()===3&&b.pierce_status()===1,'Write refused and other instance unaffected');check(!a.pierce_select(0)&&a.pierce_power(0)&&a.pierce_power(1),'Discard failed generated transaction');
 read(a,0x100);check(recv(a)===expected(0x100),'Read-only bytes unchanged');check(a.pierce_power(0)&&a.pierce_clock(1)===-1,'Mid-transaction power loss cancels stale bits');check(a.pierce_power(1),'Fresh power');read(a,0x100);check(recv(a)===expected(0x100),'Fresh selection no stale phase');end(a);
 select(a);send(a,0x03);for(const x of [4,0,0])send(a,x);check(a.pierce_status()===3&&a.pierce_clock(0)===-1,'Out-of-range rejected');
 return {stamp:'GENERATED CHIP COMPONENT ONLY',model:'ps',chip:'GD25Q20-family read subset',guestMapped:false,unlocks:false};
}
