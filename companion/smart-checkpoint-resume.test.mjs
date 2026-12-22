import {test} from 'node:test';
import assert from 'node:assert/strict';
import {localSmartPlayer} from '../smart-local/player-rtc.mjs';

test('Play waits for the real Smart player checkpoint: success, failure and later Pause',async t=>{
 let current;
 let player;t.after(()=>player?.close());
 const requests=[],scheduled=new Map();let cancellations=0;
 class Worker {
  constructor(){current=this;}
  postMessage(request){requests.push(request);}
  reply(data){const {id}=requests.shift();this.onmessage({data:{id,...data}});}
  terminate(){}
 }
 const globals={document:{hidden:false},Worker,requestAnimationFrame:f=>{scheduled.set(1,f);return 1;},cancelAnimationFrame:i=>{cancellations++;scheduled.delete(i);}};
 for(const [name,value] of Object.entries(globals)){
  const old=Object.getOwnPropertyDescriptor(globalThis,name);
  Object.defineProperty(globalThis,name,{value,configurable:true});
  t.after(()=>old?Object.defineProperty(globalThis,name,old):delete globalThis[name]);
 }
 const statuses=[];
 player=localSmartPlayer({canvas:{getContext:()=>({createImageData:()=>({})})},onSaveStatus:x=>statuses.push(x)});
 const opening=player.open(new ArrayBuffer(1),'generated');current.reply({pendingMs:0});await opening;
 const start=async()=>{
  const task=player.saveGame();await Promise.resolve();
  assert.equal(requests[0]?.op,'checkpoint');
  player.resume();assert.equal(scheduled.size,0);
  return {task};
 };
 let {task}=await start();current.reply({});await task;
 assert.equal(scheduled.size,1);
 player.pause();({task}=await start());current.reply({error:'fixture disk error'});await assert.rejects(task,/fixture disk error/);
 assert.equal(scheduled.size,1);
 player.pause();({task}=await start());player.pause();current.reply({});await task;
 assert.equal(scheduled.size,0);
 assert.deepEqual(statuses,[true,false,true]);
 const before=cancellations;
 const diagnostic=player.cardDiagnostics();await Promise.resolve();
 assert.equal(requests[0]?.op,'cardDiagnostics');current.reply({cardDiagnostics:{slot:null}});
 assert.deepEqual(await diagnostic,{slot:null});assert.equal(cancellations,before);
 assert.deepEqual(statuses,[true,false,true]);
 const interrupted=player.cardDiagnostics();player.resume();
 await assert.rejects(interrupted,/session changed/);assert.equal(requests.length,0);assert.equal(scheduled.size,1);
});
