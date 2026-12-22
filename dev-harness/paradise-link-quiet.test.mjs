import {test} from 'node:test';import assert from 'node:assert/strict';
import {inspectParadiseNativeWire as inspect,checkParadiseNativeSession as check,proveParadiseNativeQuiet as prove} from './paradise-link-quiet.mjs';
const fake=()=>({s:[460800,0,0,0,0,0,0],p:[0,0,0,0],d:[0n,0n],e:[1n,2n,3n],
 wire_status(){return Uint32Array.from(this.s);},wire_pending(){return Uint32Array.from(this.p);},
 wire_discard_status(){return BigUint64Array.from(this.d);},wire_session_epoch(){return BigUint64Array.from(this.e);}});
test('legacy and unloaded core cannot prove quiet',()=>{
 assert.throws(()=>inspect({wire_status:()=>new Uint32Array(7)}),/Missing/);
 const a=fake();a.p=[];assert.throws(()=>inspect(a),/unloaded/);
 a.p=[0,0,0,0];delete a.wire_discard_status;assert.throws(()=>inspect(a),/Missing/);
});
test('directional native consumption, drop deltas and four pending queues independently checked',()=>{
 const a=fake(),b=fake(),beforeA=inspect(a),beforeB=inspect(b);
 a.s[4]=2;b.s[4]=3;a.e[2]=190n;b.e[2]=191n;
 const args={a,b,beforeA,beforeB,aToB:3,bToA:2};
 const receipt=prove(args);assert.equal(receipt.guestVerified,false);assert.equal(receipt.unlocks,false);assert.equal(receipt.losslessVerified,false);
 assert.equal(receipt.sessionEpochUnchanged,true);assert.equal(receipt.a.cycles,'190');assert.doesNotThrow(()=>JSON.stringify(receipt));
 for(let i=0;i<4;i++){b.p[i]=1;assert.throws(()=>prove(args),/not quiet/);b.p[i]=0;}
 for(const i of [5,6]){b.s[i]=1;assert.throws(()=>prove(args),/discarded/);b.s[i]=0;}
 b.s[4]=2;assert.throws(()=>prove(args),/not quiet/);b.s[4]=0xffffffff;assert.throws(()=>prove(args),/saturated/);
});
test('same guest identity, unchanged native generations, wide counters and monotonic cycles are required',()=>{
 const a=fake(),b=fake(),base=inspect(a);assert.throws(()=>check(b,base),/different guest/);
 a.e[2]=300n;const later=check(a,base);a.e[2]=299n;assert.throws(()=>check(a,base,later),/rewound/);
 a.e[2]=301n;for(const i of [0,1]){a.e[i]++;assert.throws(()=>check(a,base),/changed/);a.e[i]--;}
 for(const i of [0,1]){a.d[i]=4294967297n;assert.throws(()=>check(a,base),/discarded/);a.d[i]=0n;}
 a.e[0]=(1n<<64n)-1n;assert.throws(()=>check(a,base),/saturated/);
});
