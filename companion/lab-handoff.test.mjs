import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prepareLabHandoff} from './lab-handoff.mjs';
const active={hasCore:true,hasRom:true,current:()=>true};
test('My Lab handoff requires the active Paradise save path to acknowledge persistence',async()=>{
 const save=async value=>prepareLabHandoff({...active,save:async()=>value});
 assert.equal(await save(true),'ready');
 for(const result of [undefined,null,false,{revision:12}])assert.equal(await save(result),'blocked');
 await assert.rejects(()=>prepareLabHandoff({...active,save:async()=>{throw Error('conflict');}}),/conflict/);
});
test('My Lab handoff rejects stale sessions and skips saving an empty workspace',async()=>{
 let isCurrent=true;
 assert.equal(await prepareLabHandoff({...active,current:()=>isCurrent,save:async()=>{isCurrent=false;return true;}}),'stale');
 const save=()=>assert.fail('should not request a save');
 assert.equal(await prepareLabHandoff({...active,hasCore:false,hasRom:false,save}),'ready');
 assert.equal(await prepareLabHandoff({...active,hasCore:false,save}),'ready');
 assert.equal(await prepareLabHandoff({...active,hasRom:false,save}),'blocked');
});

test('Paradise freezes its guest before taking the native Lab handoff checkpoint',async()=>{
 let running=true;
 const events=[];
 const suspend=()=>{events.push('pause');running=false;return ()=>{events.push('resume');running=true;};};
 const result=await prepareLabHandoff({...active,suspend,save:async()=>{
  assert.equal(running,false);events.push('capture');return true;
 }});
 assert.equal(result,'ready');assert.deepEqual(events,['pause','capture']);assert.equal(running,false);
});

test('a rejected My Lab handoff resumes only its own live guest',async()=>{
 let current=true,resumed=0;
 const suspend=()=>()=>resumed++;
 const scope={...active,suspend,current:()=>current};
 assert.equal(await prepareLabHandoff({...scope,save:async()=>false}),'blocked');
 await assert.rejects(()=>prepareLabHandoff({...scope,save:async()=>{throw Error('save issue');}}),/save issue/);
 assert.equal(resumed,2);
 assert.equal(await prepareLabHandoff({...scope,save:async()=>{current=false;return true;}}),'stale');
 assert.equal(resumed,2);
});
