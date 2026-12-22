import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {sameLocalRomRow} from '../local-db-row-ops.mjs';
const file=readFileSync(process.env.PIX_REMOVE_ROM_SOURCE||new URL('../tests/pix/app.js',import.meta.url),'utf8');
const body=file.slice(file.indexOf('async function refreshRoms()'),file.indexOf('async function selectRom('));
function deferred(){let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};}
async function setup({save=true,readDelay=null,deleteDelay=null,afterDeparture=null,locked=false,which='pix'}={}){
  const selected={id:'synthetic:a',hash:'generated-a',name:'Synthetic A',model:which,bytes:1,added:1,rom:Uint8Array.of(1).buffer};
  const other={id:'synthetic:b',hash:'generated-b',name:'Synthetic B',model:which,bytes:1,added:1,rom:Uint8Array.of(1).buffer};
  const store=new Map([[selected.id,selected],[other.id,other]]);
  const buttons=[selected,other].map(row=>({dataset:{delete:row.id}})),list={innerHTML:'',querySelectorAll:(selector)=>selector==='[data-delete]'?buttons:[]};
  const effects=[],nodes={'#romList':list,'#launch':{},'#workspace':{hidden:false}};
  const env={
    all:async()=>structuredClone([...store.values()]),
    get:async(_,id)=>{if(readDelay)await readDelay.promise;return structuredClone(store.get(id));},
    del:async(_,id)=>{effects.push('delete');store.delete(id);},
    delReviewed:async(_,id,review,{isCurrent})=>{
      if(deleteDelay)await deleteDelay.promise;
      if(!isCurrent())throw Error('stale delete');
      if(!review(store.get(id)))return false;
      effects.push('delete');store.delete(id);return true;
    },
    $:id=>nodes[id], sameLocalRomRow, MODELS:{pix:{},pixparty:{},paradise:{}}, KIDS_PLAY:false, window:{TamaKidsRoute:{locked}}, isPix:m=>m==='pix'||m==='pixparty', refreshPixOriginal:async()=>{}, esc:x=>x, toast:x=>effects.push(x),
    pearlFramePreview:{forget:()=>effects.push('preview')},clearFrame:()=>effects.push('frame'),
    renderActive(){}, refreshKey:async()=>{}, updateCount:async()=>{},
  };
  const shell=new Function(...Object.keys(env),`let activeRom,model=arguments[arguments.length-1].which,core={live:true};
  let pixDeparturePending=false,labNavigationPending=false,companionPointsOwner=null,launchPending=false,rtcChangePending=false;
  let labFrame=null;
  const effects=arguments[arguments.length-2],options=arguments[arguments.length-1];
  async function leavePixSession(){
    effects.push('departure');
    if(!options.save)return false;
    core=null;effects.push('disposed');
    options.afterDeparture?.();
    return true;
  }
  ${body}
  return {refreshRoms, select:x=>{activeRom=x;}, core:()=>core, active:()=>activeRom};`)(...Object.values(env),effects,{save,afterDeparture,which});
  shell.select(selected);await shell.refreshRoms();
  return {shell,store,buttons,selected,other,effects};
}
test('active ROM deletion confirms departure before clearing selection and deleting',async()=>{
  const t=await setup();await t.buttons[0].onclick();
  assert.deepEqual(t.effects.slice(0,3),['departure','disposed','delete']);
  assert.equal(t.shell.core(),null);assert.equal(t.shell.active(),null);assert.equal(t.store.has(t.selected.id),false);
});
test('unconfirmed active checkpoint preserves firmware, selection, and paused core',async()=>{
  const t=await setup({save:false});await t.buttons[0].onclick();
  assert.ok(t.shell.core()?.live);assert.equal(t.shell.active(),t.selected);assert.equal(t.store.has(t.selected.id),true);
  assert.equal(t.effects.includes('delete'),false);
});
test('selection switch during row review neither disposes the new session nor removes anything',async()=>{
  const wait=deferred(),t=await setup({readDelay:wait});
  const run=t.buttons[0].onclick();t.shell.select(t.other);wait.resolve();await run;
  assert.equal(t.shell.active(),t.other);assert.ok(t.shell.core()?.live);assert.equal(t.store.size,2);
});
test('removing an inactive ROM never disposes the current game or resets its preview',async()=>{
  const t=await setup();await t.buttons[1].onclick();
  assert.ok(t.shell.core()?.live);assert.equal(t.shell.active(),t.selected);assert.equal(t.store.has(t.other.id),false);
  assert.equal(t.effects.includes('departure'),false);assert.equal(t.effects.includes('frame'),false);
});
test('a replaced stored ROM row is not removed by a stale reviewed action',async()=>{
  const wait=deferred(),t=await setup({deleteDelay:wait});
  const run=t.buttons[0].onclick();await new Promise(resolve=>setImmediate(resolve));
  const replaced={...t.selected,rom:Uint8Array.of(2).buffer};t.store.set(replaced.id,replaced);wait.resolve();await run;
  assert.equal(t.store.get(replaced.id),replaced);assert.equal(t.shell.active(),t.selected);
});

test('Pix Party uses its own departure and locked or unsupported workspaces cannot remove rows',async()=>{
  const party=await setup({which:'pixparty'});await party.buttons[0].onclick();
  assert.equal(party.store.has(party.selected.id),false);
  assert.equal(party.shell.core(),null);
  for(const args of [{locked:true},{which:'paradise'}]){
    const t=await setup(args);await t.buttons[0].onclick();
    assert.ok(t.shell.core()?.live);assert.equal(t.store.size,2);
  }
});
