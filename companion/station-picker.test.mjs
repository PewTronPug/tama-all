import {test} from 'node:test';
import assert from 'node:assert/strict';
import {inspectStationPack,stationPacksFor,readStationPack} from './devices/id-atelier.mjs';
test('Station preview is edition-bound and obsolete file picker results are ignored', async()=>{
 const id=stationPacksFor('id')[0], idl=stationPacksFor('idl')[0];
 const blob=x=>new Blob([JSON.stringify(x)]);
 for(const m of ['id','idl']){
  let active=true, finish;
  const work=inspectStationPack(m,{size:100,text:()=>new Promise(resolve=>{finish=resolve;})},()=>active);
  active=false;finish('not valid JSON');
  assert.equal(await work,null);
  assert.equal((await inspectStationPack(m,blob(m==='id'?id:idl),()=>true)).model,m);
  await assert.rejects(inspectStationPack(m,blob(m==='id'?idl:id),()=>true),/does not match/);
 }
 assert.throws(()=>readStationPack('id','　'.repeat(3000)),/8 KiB/);
 await assert.rejects(inspectStationPack('idl',blob({...id,model:'idl'}),()=>true),/unavailable/);
});
