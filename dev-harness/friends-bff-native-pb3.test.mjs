import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {decodeGeneratedPb3Trace} from './friends-bff-native-pb3.mjs';
const load=async name=>{let bin=fs.readFileSync(new URL(name,import.meta.url));let mod=await WebAssembly.compile(bin);assert.equal(WebAssembly.Module.imports(mod).length,0);let e=(await WebAssembly.instantiate(mod)).exports;e._initialize();return e;};
const eq=(a,b)=>assert.deepEqual(a,b);
const copy=(e,p,n)=>new Uint8Array(e.memory.buffer,p,n).slice();
async function tx(step=10000){
 const e=await load('./friends-bff-native-pb3.wasm');assert.equal(e.friends_pb3_open(),1);assert.equal(e.friends_pb3_state(),1);
 const battery=copy(e,e.t7_checkpoint_eeprom_buffer(),4098);assert.equal(e.friends_pb3_step(step),1);assert.equal(e.friends_pb3_state(),0);for(let n=0;!e.friends_pb3_done()&&n<3000;n++)assert.equal(e.friends_pb3_step(step),1);assert.equal(e.friends_pb3_done(),1);
 const edges=new Uint32Array(e.memory.buffer,e.friends_pb3_edges(),e.friends_pb3_count()).slice(),end=e.friends_pb3_end();assert.equal(e.friends_pb3_state(),1);eq(copy(e,e.t7_checkpoint_eeprom_buffer(),4098),battery);
 return {edges,end};
}
test('actual 6502 PB3 trace exact regardless scheduler quantum; decode reference',async()=>{
 const a=await tx(),b=await tx(1000);eq(a,b);let r=decodeGeneratedPb3Trace(a.edges,a.end);
 eq([...r.first],[240,1,15,1,1,15,11,0,6,128,2,8,1,8,26,26,26,26,45]);eq([...r.second],[240,7,5,1,7,15,8,6,49]);
 assert.equal(r.edgeCount,12264);assert.equal(r.groups,252);assert.equal(r.measuredInterpacketUs,100110.5);assert.equal(r.terminalLowUs,204.75);
});
test('negative trace corrupted half period, missing carrier, backwards cycle, incomplete terminal, wrong gap',async()=>{
 const {edges,end}=await tx();
 for(const mutate of [a=>{a[1]++;return a},a=>a.slice(2),a=>{a[2]=a[1];return a},a=>a.slice(0,-2),a=>{for(let i=0;i<a.length;i++)if(a[i]>600000)a[i]+=10000;return a}])assert.throws(()=>decodeGeneratedPb3Trace(mutate(edges.slice()),end));
 assert.throws(()=>decodeGeneratedPb3Trace(edges,edges.at(-1)));
});
test('actual PB3 output decoded reference replays into separate actual PA7 CPU, fresh rollback and displaced state',async()=>{
 const {edges,end}=await tx();let {canonical}=decodeGeneratedPb3Trace(edges,end);
 const rx=async()=>{const e=await load('./friends-bff-native-pa7.wasm');assert.equal(e.friends_bff_open(),1);return e;};
 const e=await rx();e.friends_bff_pulse(0,1000);
 const state=e=>{assert.equal(e.friends_bff_capture(),1);return [copy(e,e.t7_checkpoint_buffer(),2398),copy(e,e.t7_checkpoint_eeprom_buffer(),4098),copy(e,e.t7_lcd_rgba(),48*31*4)];};
 const base=state(e);
 for(let lane=0;lane<2;lane++){for(const q of canonical.packets[lane])assert.equal(e.friends_bff_pulse(q.level,q.us),1);if(lane===0){e.friends_bff_pulse(0,50000);e.friends_bff_pulse(0,50000);}}
 e.friends_bff_pulse(0,1000);const after=state(e);assert.equal(after[0][64+256+0x82],0xa1);eq(after[0].slice(64+256+0x90,64+256+0x90+28),new Uint8Array([...decodeGeneratedPb3Trace(edges,end).first,...decodeGeneratedPb3Trace(edges,end).second]));eq(base[1],after[1]);
 for(const cp of [base,after]){const fresh=await rx();new Uint8Array(fresh.memory.buffer,fresh.t7_checkpoint_buffer(),2398).set(cp[0]);new Uint8Array(fresh.memory.buffer,fresh.t7_checkpoint_eeprom_buffer(),4098).set(cp[1]);assert.equal(fresh.friends_bff_restore(),1);eq(state(fresh),cp);}
});
test('raw measured cycle durations reach separate native receiver without nominal pulse normalization',async()=>{
 const {edges,end}=await tx(),r=decodeGeneratedPb3Trace(edges,end);
 const boot=async()=>{const e=await load('./friends-bff-native-pa7-measured.wasm');assert.equal(e.friends_bff_open(),1);return e;};
 const e=await boot(),snap=e=>{assert.equal(e.friends_bff_capture(),1);return [copy(e,e.t7_checkpoint_buffer(),2398),copy(e,e.t7_checkpoint_eeprom_buffer(),4098),copy(e,e.t7_lcd_rgba(),48*31*4)];};
 assert.equal(e.friends_bff_measured_pulse(0,4000),1);let base=snap(e);
 assert.equal(e.friends_bff_measured_pulse(1,2143),0);eq(snap(e),base);
 for(const [i,q] of r.measured.entries()){assert.equal(e.friends_bff_measured_pulse(q.carrier,q.cycles),1);if(i===9)assert.equal(e.friends_bff_capture(),0);}
 const endState=snap(e);assert.equal(e.friends_bff_measured_cycles(),960101);assert.equal(endState[0][64+256+0x82],0xa1);eq(endState[0].slice(64+256+0x90,64+256+0x90+28),new Uint8Array([...r.first,...r.second]));eq(base[1],endState[1]);
 assert.equal(e.friends_bff_measured_pulse(0,4000),0);eq(snap(e),endState);
 for(const cp of [base,endState]){const n=await boot();new Uint8Array(n.memory.buffer,n.t7_checkpoint_buffer(),2398).set(cp[0]);new Uint8Array(n.memory.buffer,n.t7_checkpoint_eeprom_buffer(),4098).set(cp[1]);assert.equal(n.friends_bff_restore(),1);eq(snap(n),cp);assert.equal(n.friends_bff_measured_pulse(1,2144),0);eq(snap(n),cp);}
});
