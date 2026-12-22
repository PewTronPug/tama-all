// Actual archived Color peripheral + separate generated-only read-only chip.
// No real ROM/pack input, no live guest CPU, never imported by public player.
export const NATIVE_PIERCE_PIN='daa81f10ac997085303165047ff0cd6e33543cadfa553cf764981171047641fb';
const expect=(value,expected,why)=>{if(value!==expected)throw Error(why+': '+value+' != '+expected);};
const generated=a=>(a^(a>>8)^(a>>16)^0x53)&255;
export async function runNativePierceFixture(binary){
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',binary)),x=>x.toString(16).padStart(2,'0')).join('');expect(sha,NATIVE_PIERCE_PIN,'Pinned generated native Pierce');
 const mod=await WebAssembly.compile(binary);expect(WebAssembly.Module.imports(mod).length,0,'No host imports');
 const instantiate=async model=>{const {exports:e}=await WebAssembly.instantiate(mod);e._initialize();expect(e.color_pierce_fixture_state(),0,"Unopened fixture must be detached");expect(e.color_pierce_fixture_attach(),0,"No pre-open attachment");expect(e.color_pierce_fixture_detach(),0,"No pre-open detach");expect(e.color_pierce_fixture_select(1),0,"No pre-open select");expect(e.color_pierce_fixture_byte(0),-1,"No pre-open byte");expect(e.color_pierce_fixture_save(),0,"No pre-open checkpoint");expect(e.color_pierce_fixture_open(model),1,'Exact generated model opens');return Object.fromEntries(Object.entries(e).filter(([k])=>k.startsWith('color_pierce_fixture_')).map(([k,v])=>[k.slice('color_pierce_fixture_'.length),v]));};
 const p=await instantiate(13),idl=await instantiate(12),other=await instantiate(13);
 expect(idl.attach(),0,'iD L cannot attach a P’s chip even with same generated ROM digest');expect(idl.state(),0,'Foreign model remains clean');
 expect(p.save(),98128,'Initial generated native CCP1 available');expect(p.attach(),1,'P’s selects private attachment');expect(p.save(),0,'No checkpoint attached');expect(p.byte(0x9f),-1,'Unselected byte refused');
 expect(p.select(1),1,'Native select low');expect(p.byte(0x9f),255,'ID command high-Z mapped to idle byte');for(const x of [0xc8,0x40,0x12])expect(p.byte(0),x,'Documented reference family ID');expect(p.select(0),1,'Native select high');
 const read=(e,address,fast=false)=>{expect(e.select(1),1,'select');expect(e.byte(fast?0x0b:0x03),255,'read command');for(const x of [(address>>16)&255,(address>>8)&255,address&255])expect(e.byte(x),255,'address');if(fast)expect(e.byte(0),255,'dummy');};
 read(p,0xff);expect(p.byte(0),generated(0xff),'Native SIO RX first');expect(p.byte(0),generated(0x100),'Next native SIO RX');expect(p.select(0),1,'de-select');expect(p.detach(),1,'Quiet eject');expect(p.save(),98128,'Generated CCP1 available after quiet detach');
 expect(other.attach(),1,'Independent guest fixture');read(other,0x100,true);expect(other.byte(0),generated(0x100),'Independent fast read');expect(other.detach(),0,'Selected eject is discard');expect(other.state(),3,'Discard required');expect(other.save(),0,'No failed guest checkpoint');expect(other.attach(),0,'No reattach quarantined guest');
 expect(p.attach(),1,'Reattach clean guest');expect(p.select(1),1,'select');expect(p.byte(0x02),-1,'Generated write command refuses');expect(p.state(),3,'Mutation not allowed');expect(p.detach(),0,'Faulted eject never clean');expect(p.save(),0,'No faulted checkpoint');expect(idl.save(),98128,'Foreign model unaffected');
 return {stamp:'GENERATED NATIVE MMIO ONLY',model:'ps',guestVerified:false,unlocks:false};
}
