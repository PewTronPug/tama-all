import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {assetManifest,assetFor,localAssetURL} from './asset-manifest.mjs';
import {registry} from './registry.mjs';
test('all 15 edition manifests have unique declared art paths and real device icons',()=>{
 assert.deepEqual(Object.keys(assetManifest).sort(),Object.keys(registry).sort());
 const seen=new Set();
 for(const [device,group] of Object.entries(assetManifest)){
  assert(existsSync(new URL(localAssetURL(device,group.deviceIcon))));
  assert(group.items.length>0);
  for(const row of group.items){
   assert.equal(assetFor(device,row.kind,row.id),row);
   assert(row.path.startsWith('assets/companion/'+device+'/'));
   assert(row.title&&row.device===device);
   assert(!seen.has(row.path));seen.add(row.path);
   if(row.art){
    assert(existsSync(new URL(localAssetURL(device,row.path))));
    assert(row.art.licenseURL.startsWith('https://creativecommons.org/')&&row.art.width>0&&row.art.height>0);
   }
   else assert.equal(localAssetURL(device,row.path),null);
  }
 }
});
test('foreign model art, traversal, and unreviewed resources never become URLs',()=>{
 assert(assetFor('id','atelier','photo-dress'));
 assert.equal(assetFor('idl','atelier','photo-dress'),null);
 assert.equal(assetFor('fouruplus','touch-card','retro'),null);
 assert.equal(assetFor('pix','item','party-bunting'),null);
 for(const path of ['device-icons/fouru.svg','https://example.test/logo.png','//example.test/image.png','../device-icons/fouruplus.svg','assets/companion/fouruplus/touch-card/retro.png'])assert.equal(localAssetURL('fouruplus',path),null);
 assert.equal(localAssetURL('__proto__','anything'),null);
});

test('checked-in edition manifests match curated inventory and private asset boundaries',()=>{
 for(const [device,row] of Object.entries(assetManifest)){
  const json=JSON.parse(readFileSync(new URL('../assets/companion/'+device+'/manifest.json',import.meta.url)));
  assert.equal(json.device,device);
  assert.deepEqual(json.entries.map(a=>a.path),row.items.map(a=>a.path));
  for(const ref of json.sources)assert.equal(new URL(ref.url).protocol,'https:');
  for(const item of json.entries){
   assert.match(item.assetReason,/\S/);
   if(item.status==='exact-online-reference'){
    assert.ok(item.sourceURL);assert.equal(item.license,null);assert.equal(item.dimensions,null);
   }
  }
 }
 const art=Object.values(assetManifest).flatMap(a=>a.items.filter(x=>x.art));
 assert.equal(art.length,2);
 assert(art.every(x=>x.kind==='hardware'));
 assert.equal(localAssetURL('ps',art.find(x=>x.device==='friends').path),null);
 assert.equal(assetFor('paradise','lab-item','party-tiara').reference.title,'Bandai · Paradise gifts and My Lab');
});

test('Smart stock cards link to exact Bandai references without becoming local slot payloads',()=>{
 const rows=assetManifest.smart.items.filter(a=>a.kind==='stock-card');
 assert.deepEqual(rows.map(a=>a.id),['1996-friends','rainbow-friends','sweets-friends','pastel-friends','melody-friends','sanrio-characters','pixar-friends','gourmet-friends']);
 for(const row of rows){
  assert.equal(new URL(row.reference.url).hostname,'toy.bandai.co.jp');
  assert.equal(localAssetURL('smart',row.path),null);
  assert.equal(assetFor('smart','card',row.id),null);
  assert.equal(assetFor('fouru','stock-card',row.id),null);
 }
});

test('Pierce and full Tama-Go figure references match their physical product variants',()=>{
 assert.match(assetFor('ps','pierce','miraculize').reference.url,/4543112764607000$/);
 for(const [id,number] of [['mame',101],['meme',110],['kuchi',120]]){
  const row=assetFor('tamago','figure',id);
  assert(row.reference.title.endsWith('#'+number));
  assert.equal(localAssetURL('tamago',row.path),null);
 }
});

test('licensed hardware derivatives stay byte-identical and match their declared dimensions',()=>{
 const approved=new Map([
  ['assets/companion/ps/hardware/aikatsu-device.webp','2fb24344cac413516012b5fb64bbd288e66bc05d29d3dc8782e53379a4e5f3aa'],
  ['assets/companion/friends/hardware/eu-device.webp','dc566a8821693990c843fed100165792c5105f124a2d8cf44aa26539c12c801f']
 ]);
 const files=readdirSync(new URL('../assets/companion/',import.meta.url),{recursive:true,withFileTypes:true})
  .filter(x=>x.isFile()&&x.name!=='manifest.json'&&x.name!=='ATTRIBUTION.md');
 assert.deepEqual(files.map(x=>x.name).sort(),['aikatsu-device.webp','eu-device.webp']);
 for(const [device,manifest] of Object.entries(assetManifest)){
  for(const item of manifest.items.filter(x=>x.art)){
   const bytes=readFileSync(new URL(localAssetURL(device,item.path)));
   assert.equal(createHash('sha256').update(bytes).digest('hex'),approved.get(item.path),item.path);
   assert.equal(bytes.toString('ascii',8,16),'WEBPVP8 ');
   assert.deepEqual([...bytes.subarray(23,26)],[157,1,42]);
   assert.equal(bytes.readUInt16LE(26)&0x3fff,item.art.width);
   assert.equal(bytes.readUInt16LE(28)&0x3fff,item.art.height);
  }
 }
});

test('Smart reference summaries cannot be interpreted as slot or DLC input',async()=>{
 const {smartStockCards}=await import('./art-sources.mjs');
 const {prepareCardChange}=await import('./devices/smart.mjs');
 const qualifiers=['Monochrome','Sky-themed','Dessert-themed','Pastel','Music-themed','Sanrio','Pixar','Food-themed'];
 assert.equal(smartStockCards.length,qualifiers.length);
 for(const [i,card] of smartStockCards.entries()){
  assert.ok(card.summary.includes(qualifiers[i]));
  assert.equal(assetFor('smart','stock-card',card.id).reference.url,card.reference.url);
  assert.throws(()=>prepareCardChange(null,card.id,true));
 }
});
