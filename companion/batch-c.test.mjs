import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyTouch,tapLocal,inspectPack,profiles} from './devices/fouru-hub.mjs';
import {validateNfcBackup} from './fouru-panel.mjs';
import {simulateVisit,stationPresetList,visits} from './devices/meets-on.mjs';
test('4U and 4U+ reject cross-edition packs and backup ledgers',()=>{
 for(const id of ['fouru','fouruplus']){
  const other=id==='fouru'?'fouruplus':'fouru';
  const a={model:id,format:profiles[id].format,title:'Catalog',items:[{kind:'room',name:'House'}]};
  assert.deepEqual(inspectPack(id,JSON.stringify(a)),a);
  assert.throws(()=>inspectPack(other,JSON.stringify(a)),/edition/);
  assert.throws(()=>validateNfcBackup(other,[{type:'nfc-ledger',value:emptyTouch(id)}]),/ledger/);
 }
 assert.throws(()=>inspectPack('fouru',JSON.stringify({model:'fouru',format:profiles.fouru.format,title:'x',items:[{kind:'plus-destination',name:'x'}]})),/entry/);
});
test('touches reach 1000, max four Bingo events daily, reset only on later day and lucky odds differ',()=>{
 let s=emptyTouch('fouru'),wins=0;
 for(let i=0;i<1000;i++){const r=tapLocal('fouru',s,new Date(2030,4,13),.28);s=r.state;wins+=r.bingo;assert(r.slots);}
 assert.equal(wins,4);assert.equal(s.bingo,4);assert.equal(s.touches,1000);
 const next=tapLocal('fouru',s,new Date(2030,4,14),.28);assert.equal(next.state.daily,1);assert(!next.slots);
 assert.equal(tapLocal('fouru',next.state,new Date(2030,4,13),.8).state.day,next.state.day);
});
test('Station events and catalog are immutable local previews',()=>{
 for(const row of visits)assert.equal(simulateVisit(row.id).status,'preview-only');
 assert.equal(stationPresetList('autumn','wallpaper').length,1);
 assert.throws(()=>stationPresetList('all','ble'));
 assert.throws(()=>simulateVisit('unknown'));
});

test('all five Touch Card previews are original edition-scoped manifests',async()=>{
 const {previewTouchCard}=await import('./devices/fouru-hub.mjs');
 for(const id of ['fouru','fouruplus']){
  const other=id==='fouru'?'fouruplus':'fouru';
  for(const [card] of profiles[id].cards){
   const manifest=previewTouchCard(id,card);
   assert.equal(manifest.items.length,3);
   validateNfcBackup(id,[{type:'nfc-pack',value:manifest}]);
   assert.throws(()=>previewTouchCard(other,card),/unavailable/);
   assert.throws(()=>validateNfcBackup(other,[{type:'nfc-pack',value:manifest}]),/edition/);
   assert.equal(manifest.items.some(x=>x.kind==='plus-destination'),id==='fouruplus');
  }
 }
});

test('App Park postcards are bounded local IDs, never Meets Studio payloads',async()=>{
 const {parkPostcard,validateParkBackup}=await import('./devices/meets-on.mjs');
 const cards=visits.map(v=>parkPostcard(v.id));
 validateParkBackup({slot:null,designs:cards});
 assert.throws(()=>validateParkBackup({slot:null,designs:[...cards,cards[0]]}),/duplicate/);
 assert.throws(()=>validateParkBackup({slot:null,designs:[{...cards[0],ble:'sample'}]}));
 assert.throws(()=>validateParkBackup({slot:'other',designs:[]}));
 assert.throws(()=>parkPostcard('unknown'));
});

test('4U local pack lookup is stable and refuses other game slots, 4U+, and hardware codes',async()=>{
 const {previewTouchCard,localPackCode,lookupLocalPack}=await import('./devices/fouru-hub.mjs');
 const value=previewTouchCard('fouru','stage'),plus=previewTouchCard('fouruplus','parade-plus');
 const record={type:'nfc-pack',value};
 const code=localPackCode('fouru',value);
 assert.match(code,/^LOCAL-4U-[0-9A-F]{8}$/);
 assert.equal(localPackCode('fouru',structuredClone(value)),code);
 assert.deepEqual(lookupLocalPack('fouru',[record],code.toLowerCase()),value);
 assert.throws(()=>lookupLocalPack('fouru',[],code),/game slot/);
 assert.throws(()=>lookupLocalPack('fouruplus',[{type:'nfc-pack',value:plus}],code),/edition/);
 assert.throws(()=>lookupLocalPack('fouru',[record],'12345678'),/edition/);
 assert.throws(()=>localPackCode('fouru',plus),/edition/);
});
