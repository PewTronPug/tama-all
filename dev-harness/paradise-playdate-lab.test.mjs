import {test} from 'node:test';
import assert from 'node:assert/strict';
import {exerciseParadisePlaydate} from './paradise-playdate-lab.mjs';
const sha=d=>d.repeat(64), id=(role,edition='water')=>({role,model:'paradise',edition,revision:'generated',sha256:sha(role==='host'?'1':'2')});
const guest=(phase,role)=>({phase,role,ticks:0,wire_clear(){this.consumed=0;this.host=0;this.out=0;this.epoch=(this.epoch||0)+1;return true;},wire_pending(){return Uint32Array.of(0,this.host||0,0,this.out||0);},wire_discard_status(){return new BigUint64Array(2);},wire_session_epoch(){return BigUint64Array.of(BigInt(this.epoch||0),BigInt(this.epoch||0),BigInt(this.ticks||this.n||0));},wire_status(){return Uint32Array.of(461538,0,0,0,this.consumed||0,0,0);},tick(n){this.consumed=(this.consumed||0)+(this.host||0);this.host=0;this.ticks+=n;this.out=this.ticks===1000?1:0;},
  wire_take(){const out=this.out?Uint8Array.of(role==='host'?1:2):new Uint8Array();this.out=0;return out;},wire_rx(bytes){this.host=(this.host||0)+bytes.length;return true;}});
test('distinct generated playdate fixtures never grant guest credit; both reload and rollback',async()=>{
 for(const mode of ['success','transient','wrong-edition','role','cancel','late-cancel','identity','rollback','cold','same','reused-observation']){
  const host=guest('live','host'),visitor=guest('live','visitor'),controller=new AbortController();
  let discarded=[];const reused={};
  const job=exerciseParadisePlaydate({host,visitor,fixtures:{host:id('host'),visitor:id('visitor',mode==='wrong-edition'?'sky':'water')},
   signal:controller.signal,identify:(g,role)=>mode==='identity'&&g.phase==='cold'?id(role,'sky'):id(role),
   observe:(_,role,phase)=>Object.assign(mode==='reused-observation'?reused:{},{role:mode==='role'&&phase==='before'?'wrong':role,screen:phase==='before'?'link-ready':'idle',
    evidenceKind:mode==='transient'?'event':'relationship',
    value:phase==='completed'||phase==='cold-reload'&&!['cold','transient'].includes(mode)?'changed':'base',
    persistence:mode==='transient'?'transient':'native'}),
   nativePlaydate:({step})=>{step(2);if(mode==='cancel')controller.abort();},
   snapshot:(_,role,phase)=>({sha256:sha(phase==='baseline'?(role==='host'?'3':'4'):(role==='host'?'5':'6'))}),
   reopen:(g,role)=>mode==='same'?g:guest('cold',role),
   rollback:({role,baseline,displaced})=>{const g=guest('rollback',role);if(mode==='late-cancel')controller.abort();
    return {guest:g,appliedSha256:mode==='rollback'?sha('8'):baseline.sha256,retainedDisplacedSha256:displaced.sha256};},
   dispose:all=>{discarded=all;}});
  if(mode==='success'||mode==='transient'||mode==='reused-observation'){
   const result=await job;assert.equal(result.guestVerified,false);assert.equal(result.unlocks,false);assert.equal(discarded.length,6);
  }else{
   await assert.rejects(job);
   assert(discarded.includes(host)&&discarded.includes(visitor));
   if(mode==='late-cancel')assert(discarded.some(g=>g.phase==='rollback'));
  }
 }
});
