import {test} from 'node:test';
import assert from 'node:assert/strict';
import {exerciseNeonFood,exerciseNeonLabInvite} from './paradise-neon-lab.mjs';
const hash=x=>x.repeat(64);
const id=(role,edition=role==='neon'?'neon-planets':'my-lab')=>({role,edition,revision:'generated',sha256:hash(role==='neon'?'1':'2')});
const guest=phase=>({phase,n:0,tick(n){this.consumed=(this.consumed||0)+(this.host||0);this.host=0;this.n+=n;this.out=this.n===1000?1:0;},wire_clear(){this.consumed=0;this.host=0;this.out=0;this.epoch=(this.epoch||0)+1;return true;},wire_pending(){return Uint32Array.of(0,this.host||0,0,this.out||0);},wire_discard_status(){return new BigUint64Array(2);},wire_session_epoch(){return BigUint64Array.of(BigInt(this.epoch||0),BigInt(this.epoch||0),BigInt(this.ticks||this.n||0));},wire_status(){return Uint32Array.of(461538,0,0,0,this.consumed||0,0,0);},wire_take(){const out=this.out?Uint8Array.of(7):new Uint8Array();this.out=0;return out;},wire_rx(bytes){this.host=(this.host||0)+bytes.length;return true;}});
for(const [action,run] of [['food',exerciseNeonFood],['invite',exerciseNeonLabInvite]]){
 test('generated '+action+' role, Neon revision, cold reload, exact rollback and teardown',async()=>{
  for(const mode of ['observed','land','unverified','role','wrong-action','nonadult','full-garden','cold-mismatch','bad-rollback','cancel','late-cancel','reused-observation']){
   if(mode==='full-garden'&&action==='food')continue;
   const ctl=new AbortController();let disposed=[],moves=0;const reused={};
   const food=action==='food';
   const source=guest('lab'),target=guest('neon');
   const running=run({mylab:source,neon:target,signal:ctl.signal,fixtures:{
     mylab:id('mylab'),neon:id('neon',mode==='land'?'land':mode==='unverified'?'unknown':'neon-planets')},
    identify:(_,role)=>mode==='role'&&role==='neon'?id('mylab'):id(role),
    observe:(_,role,phase)=>{
      const observation=()=>{
      const baseline=phase==='before'||phase==='rolled-back'||mode==='cold-mismatch'&&phase==='cold-reload';
      if(food)return role==='mylab'?{screen:mode==='wrong-action'?'lab-invite-ready':'send-food-ready',simulationForm:'form A'}:
        baseline?{screen:'get-food-ready',stage:mode==='nonadult'?'child':'adult',currentTama:'Adult A'}:
        {stage:'egg',currentTama:'Egg',specialFoodForm:'form A',specialFoodName:'observed meal',receiptPlanet:'observed planet',releasedTo:'field',releasedAdult:'Adult A'};
      return role==='mylab'?{screen:mode==='wrong-action'?'send-food-ready':'lab-invite-ready',
        garden:baseline?mode==='full-garden'?['1','2','3','4','5','6']:['Adult B']:['Adult A','Adult B']}:
        baseline?{screen:'release-into-lab-ready',stage:mode==='nonadult'?'child':'adult',currentTama:'Adult A'}:{stage:'egg',currentTama:'Egg'};
      };
      const evidence=observation();
      if(mode!=='reused-observation')return evidence;
      for(const key of Object.keys(reused))delete reused[key];
      return Object.assign(reused,evidence);
    },
    nativeTransfer:({step})=>{moves++;step(2);if(mode==='cancel')ctl.abort();},
    checkpoint:(_,role,phase)=>({sha256:hash(phase==='baseline'?(role==='neon'?'3':'4'):(role==='neon'?'5':'6'))}),
    reopen:()=>guest('fresh'),
    rollback:({baseline,displaced})=>{const g=guest('restored');if(mode==='late-cancel')ctl.abort();
      return {guest:g,appliedSha256:baseline.sha256,retainedDisplacedSha256:mode==='bad-rollback'?hash('8'):displaced.sha256};},
    dispose:guests=>{disposed=guests;}});
   if(mode==='observed'||mode==='reused-observation'){
     const receipt=await running;assert.equal(receipt.action,food?'send-food':'lab-invite');
     assert.equal(receipt.guestVerified,false);assert.equal(receipt.unlocks,false);assert.equal(disposed.length,6);
   }else{
     await assert.rejects(running);
     assert(disposed.includes(source)&&disposed.includes(target));
     if(['land','unverified','role','wrong-action','nonadult','full-garden'].includes(mode))assert.equal(moves,0);
     if(mode==='late-cancel')assert(disposed.some(g=>g.phase==='restored'));
   }
  }
 });
}
