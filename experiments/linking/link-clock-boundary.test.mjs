import {test} from 'node:test';
import assert from 'node:assert/strict';
import {OneScreenLink} from './one-screen-link.mjs';
import {EmulationClock} from './emulation-clock.mjs';

function fixture(){
 const out=[], clock=new EmulationClock(0);
 const data={ticks:0,sends:0,attached:0,detached:0};
 const link=new OneScreenLink({
  available:()=>true,attach:()=>{data.attached++;return true;},
  detach:()=>{data.detached++;},cancelInputs:()=>{},
  rebaseCpu:now=>clock.reset(now),queueFinalLabB:()=>{data.sends++;},
  report:message=>out.push(message)
 },{holdMs:100,sendMs:300});
 const on=(type,now,which)=>link.handle({type,which},now);
 return {out,clock,link,on,data,step(now){link.service(now);if(!link.wirePaused)clock.advance(now,value=>{data.ticks+=value;});}};
}

test('backgrounded transfer resumes without clock catch-up or repeating the send',()=>{
 const f=fixture(),{on,link,data}=f;
 on('linkView',0,'lab');on('linkReady',1,'lab');
 on('linkView',24,'para');on('linkReady',25,'para');on('linkStart',26);
 f.step(36);assert.equal(data.ticks,10000);
 on('linkView',37,null);assert(link.wirePaused);
 f.step(90);assert.equal(data.ticks,10000);
 on('linkFinish',91);assert(link.active);
 on('linkView',100,'para');f.step(111);
 assert.equal(data.ticks,21000);
 assert.equal(data.sends,1);
 on('linkFinish',112);assert.equal(data.detached,1);
});

test('returning exactly at the hidden deadline expires once, then reset can retry',()=>{
 const {on,link,data,out}=fixture();
 on('linkView',0,'lab');on('linkReady',1,'lab');
 on('linkView',2,'para');on('linkReady',3,'para');on('linkStart',4);
 on('linkView',5,null);
 on('linkView',105,'para');
 assert.equal(data.detached,1);assert(!link.active);
 assert.deepEqual(out.filter(x=>x.reason).map(x=>x.reason),['hidden-timeout']);
 on('linkFinish',106);assert.equal(data.detached,1);
 on('linkReset',107);
 on('linkView',108,'lab');on('linkReady',109,'lab');
 on('linkView',110,'para');on('linkReady',111,'para');on('linkStart',112);
 assert(link.active);assert.equal(data.sends,2);assert.equal(data.attached,2);
});

test('an incompatible actual wire rejects pairing without queuing a send, then a compatible retry attaches once',async()=>{
 const {ReceiverLink}=await import('./receiver-link.mjs');
 const trace=[];
 const relay=new ReceiverLink(e=>trace.push(e));
 const lab={wire_clear:()=>true};let compatible=false,sends=0;
 const para={wire_clear:()=>compatible};
 const link=new OneScreenLink({
  available:()=>!relay.status()?.attached, report:e=>trace.push(e), cancelInputs(){}, rebaseCpu(){},
  attach(id){relay.attach(id,lab,para);return relay.status()?.attached===true;},
  detach(id){assert(relay.close(id));}, queueFinalLabB(){sends++;}
 });
 function arm(t){
  link.handle({type:'linkView',which:'lab'},t);
  link.handle({type:'linkReady',which:'lab'},t+1);
  link.handle({type:'linkView',which:'para'},t+2);
  link.handle({type:'linkReady',which:'para'},t+3);
  link.handle({type:'linkStart'},t+4);
 }
 arm(10);
 assert.equal(sends,0);assert.equal(relay.status(),undefined);assert(!link.active);
 assert(trace.some(e=>e.reason==='wire-attach-failed'));
 link.handle({type:'linkReset'},20);
 compatible=true;arm(30);
 link.handle({type:'linkStart'},35);
 assert.equal(sends,1);assert.equal(relay.status()?.attached,true);
 link.handle({type:'linkCancel'},36);
 assert.equal(relay.status(),undefined);assert.equal(sends,1);
});
