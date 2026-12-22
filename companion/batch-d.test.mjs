import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cards,prepareCardChange,validateSmartBackup} from './devices/smart.mjs';
import {itemsFor,encodePreview,decodePreview,validatePixBackup} from './devices/pix-code-studio.mjs';
import {makeMatrix} from './pix-panel.mjs';
test('Smart slot replace requires confirmation and Station backups cannot load external DLC',()=>{
 for(const {id} of cards)assert(prepareCardChange(null,id).changed);
 assert.throws(()=>prepareCardChange('garden','night'),/Confirm/);
 assert(prepareCardChange('garden','night',true).changed);
 assert.throws(()=>validateSmartBackup({slot:'retail.bin',designs:[]}));
 assert.throws(()=>validateSmartBackup({slot:null,designs:[{type:'smart-event-preview',id:'confetti',hex:'01'}]}));
});
test('Pix local code namespace separates Party items, playdate direction and hardware',()=>{
 for(const model of ['pix','pixparty'])for(const {id} of itemsFor(model)){
  const code=encodePreview(model,model,id);
  assert.equal(decodePreview(code,model).hardwareCompatible,false);
 }
 const p=encodePreview('pixparty','pix','garden-invite');
 assert.equal(decodePreview(p,'pix').kind,'playdate');
 assert.throws(()=>decodePreview(p,'pixparty'),/receiver/);
 assert.throws(()=>encodePreview('pix','pixparty','garden-invite'),/direction/);
 assert.throws(()=>encodePreview('pixparty','pix','party-bunting'),/available/);
 assert.throws(()=>decodePreview('hardware-code','pix'),/not a hardware/);
 assert.throws(()=>validatePixBackup('pixparty',[{type:'pix-local-code',code:p}]));
 assert.throws(()=>decodePreview(p.replace('"v":1','"v":1,"v":1'),'pix'),/encoding/);
});
test('QR implementation encodes only validated local ASCII preview payloads',()=>{
 const p=encodePreview('pix','pix','petal-crown'),m=makeMatrix(p,'pix');
 assert(m.length>=21&&m.every(row=>row.length===m.length));
 assert.deepEqual(m[0].slice(0,7),Array(7).fill(true));
 assert.notDeepEqual(m,makeMatrix(encodePreview('pix','pix','cloud-chair'),'pix'));
 assert.throws(()=>makeMatrix(p,'pixparty'));
});

test('Smart catalog previews filter card content and draw clock hands for a manual time only',async()=>{
 const {idFor,cardPreview}=await import('./devices/smart.mjs');
 assert.equal(cardPreview(null),null);
 assert.throws(()=>cardPreview('4u'),/Unknown/);
 assert.throws(()=>cardPreview('garden','unknown'),/category/);
 assert.throws(()=>cardPreview('garden','all',24,0),/24-hour/);
 const p=cardPreview('bakery','clock-face',3,0);
 assert.deepEqual(p.items,[['clock-face','Cookie Dial']]);
 assert.deepEqual([p.dial.hour,p.dial.minute],[[22,16],[16,6]]);
 assert.equal(p.dial.label,'03:00');assert.equal(idFor('bakery'),'bakery');
 assert.deepEqual(cardPreview('night','meal').items,[]);
});
test('saved Pix library selects only valid previews for its own receiver',async()=>{
 const {savedPixPreviews}=await import('./pix-panel.mjs');
 const item=encodePreview('pix','pix','garden-rice');
 const invite=encodePreview('pixparty','pix','garden-invite');
 const party=encodePreview('pixparty','pixparty','party-bunting');
 const entries=[item,invite,party,'not a preview'].map(code=>({type:'pix-local-code',code}));
 assert.deepEqual(savedPixPreviews(entries,'pix').map(r=>[r.code,r.kind]),[[item,'meal'],[invite,'playdate']]);
 assert.deepEqual(savedPixPreviews(entries,'pixparty').map(r=>r.code),[party]);
});
