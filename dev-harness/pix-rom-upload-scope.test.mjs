import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const file=readFileSync(new URL('../tests/pix/app.js',import.meta.url),'utf8');
const select=file.slice(file.indexOf('function adultPixRomControlsLocked'),file.indexOf('let pixNotesEpoch='));
const upload=file.slice(file.indexOf("$('#addRom').onclick"),file.indexOf('async function refreshKey('));
function deferred(){let resolve;const promise=new Promise(r=>resolve=r);return {resolve,promise};}
function sandbox({save=true,KIDS_PLAY=false,locked=false}={}){
  const nodes=new Map(),stored=[],log=[],route={locked};
  const $=id=>{if(!nodes.has(id))nodes.set(id,{value:'',hidden:false,click(){log.push('chooser');}});return nodes.get(id);};
  const env={$,KIDS_PLAY,window:{TamaKidsRoute:route},isPix:m=>m==='pix'||m==='pixparty',MODELS:{pix:{},pixparty:{}},
    put:async(_,row,{isCurrent})=>{if(!isCurrent())throw Error('scope');stored.push(structuredClone(row));},
    renderActive(){},refreshPixOriginal:async()=>{},refreshRoms:async()=>{},refreshKey:async()=>{},updateCount:async()=>{},
    setLoading(){},hideLoading(){},loadWasm:async()=>{},wasm:{rom_sha256:()=>Uint8Array.of(7)},hex:()=> 'generated',toast:x=>log.push(x),
  };
  const initial={id:'pix:old',hash:'old',model:'pix'},session={slot:initial.id};
  const api=new Function(...Object.keys(env),'initial','session','save','log',`
    let model='pix',activeRom=initial,core=session,pixDeparturePending=false,launchPending=false,rtcChangePending=false;
    async function leavePixSession(){log.push('departure');if(!save)return false;core=null;return true;}
    ${select}${upload}
    return {upload:node=>$('#romFile').onchange(node),choose:()=>$('#addRom').onclick(),selectRom,
      change:(row)=>{activeRom=row;model=row.model;core={slot:row.id};},clear:()=>{activeRom=null;core=null;},
      current:()=>({activeRom,core})};`)(...Object.values(env),initial,session,save,log);
  return {route,stored,log,initial,session,api};
}
function pendingFile(read){return {target:{value:'generated',files:[{name:'Generated firmware',arrayBuffer:read}]}};}
test('wrong model, same-model reselect and late parent lock reject a pending Pix firmware read',async()=>{
  for(const kind of ['model','selection','parent']){
    const t=sandbox(),wait=deferred(),event=pendingFile(()=>wait.promise),run=t.api.upload(event);
    if(kind==='model')t.api.change({id:'pixparty:x',model:'pixparty',hash:'x'});
    else if(kind==='selection')t.api.change({...t.initial});
    else t.route.locked=true;
    wait.resolve(Uint8Array.of(42).buffer);await run;
    assert.equal(t.stored.length,0);assert.equal(t.log.includes('departure'),false);
    assert.equal(event.target.value,'');assert.match(t.log.at(-1),/selected game changed/i);
  }
});
test('exact generated firmware stored; a same-model live slot is adopted only after save confirmation',async()=>{
  for(const save of [false,true]){
    const t=sandbox({save});
    await t.api.upload(pendingFile(async()=>Uint8Array.of(21,22).buffer));
    assert.equal(t.stored[0].id,'pix:generated');assert.equal(t.stored[0].bytes,2);
    assert.deepEqual([...new Uint8Array(t.stored[0].rom)],[21,22]);
    assert.equal(t.log[0],'departure');
    assert.equal(t.api.current().activeRom.id,save?'pix:generated':'pix:old');
    assert.equal(t.api.current().core,save?null:t.session);
    assert.match(t.log.at(-1),save?/stored in this browser/i:/previous game was kept selected/i);
  }
});
test('Kids and parent-locked adult cannot open chooser or read file; exact approved ticket still selects',async()=>{
  const kid={id:'pix:approved',model:'pix'},row={...kid,hash:'approved'};
  for(const options of [{KIDS_PLAY:kid},{locked:true}]){
    const t=sandbox(options);let read=false;
    t.api.choose();await t.api.upload(pendingFile(()=>{read=true;return Uint8Array.of(1).buffer;}));
    assert.equal(read,false);assert.equal(t.log.includes('chooser'),false);
    t.api.clear();
    assert.equal(await t.api.selectRom(row),false);
    assert.equal(await t.api.selectRom(row,{kidTicket:{...kid}}),false);
    assert.equal(await t.api.selectRom(row,{kidTicket:kid}),Boolean(options.KIDS_PLAY));
  }
});
