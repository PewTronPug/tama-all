import {registry} from './registry.mjs';
import {modelSources,exactSource,reusable,smartStockCards} from "./art-sources.mjs";
import {labTemplates,labCatalog} from './devices/paradise.mjs';
import {atelierFor,stationPacksFor} from './devices/id-atelier.mjs';
import {profiles} from './devices/fouru-hub.mjs';
import {visits,stationPresetList} from './devices/meets-on.mjs';
import {PS_CATALOG,PS_PIERCES} from './devices/ps.mjs';
import {market,figures} from './devices/deka-town.mjs';
import {friendsCatalog} from './devices/friends.mjs';
import {cards,drops} from './devices/smart.mjs';
import {itemsFor} from './devices/pix-code-studio.mjs';

const slug=s=>s.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const entries=(kind,xs)=>xs.map(x=>[kind,x.id??slug(x.title),x.title??x.name]);
const pairs=(kind,xs)=>xs.map(([id,title])=>[kind,id,title]);
const atelier=id=>[...entries('atelier',atelierFor(id)),...entries('station-pack',stationPacksFor(id))];
const rootRows={
 paradise:[...Object.keys(labTemplates).map(id=>['craft',id,id[0].toUpperCase()+id.slice(1)]),...labCatalog.map(([title])=>['lab-item',slug(title),title])],
 idl:atelier('idl'), id:atelier('id'),
 fouru:pairs('touch-card',profiles.fouru.cards),fouruplus:pairs('touch-card',profiles.fouruplus.cards),
 on:[...entries('park',visits),...entries('preset',stationPresetList())],
 ps:[...entries('design',PS_CATALOG),...entries('pierce',PS_PIERCES)],
 pluscolor:entries('market',market),p1:[['reference','growth-chart','Gen 1 growth chart']],
 p2:[['reference','growth-chart','Gen 2 growth chart']],
 tamago:entries('figure',figures),friends:entries('catalog',friendsCatalog),
 smart:[...entries('card',cards),...entries('station-drop',drops),...entries('stock-card',smartStockCards)],
 pix:entries('item',itemsFor('pix')),pixparty:entries('item',itemsFor('pixparty'))
};
const token=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
function declaredPath(device,kind,id){
 if(!Object.hasOwn(registry,device)||!token.test(kind)||!token.test(id))throw Error('Invalid Companion image entry');
 return `assets/companion/${device}/${kind}/${id}.png`;
}
export const assetManifest=Object.freeze(Object.fromEntries(Object.entries(rootRows).map(([device,rows])=>{
 function make(kind,id,title,art){
  const expected=declaredPath(device,kind,id), reference=exactSource(device,kind,id);
  if(art&&![expected,expected.replace(/\.png$/,'.webp')].includes(art.path))throw Error('Invalid licensed image path');
  return Object.freeze({device,kind,id,title,path:art?.path??expected,reference,art:art??null});
 }
 const items=rows.map(([kind,id,title])=>make(kind,id,title,reusable[device+'/'+kind+'/'+id]));
 for(const [key,art] of Object.entries(reusable)){
  const [model,kind,id]=key.split('/');
  if(device===model&&!items.some(x=>x.kind===kind&&x.id===id))items.push(make(kind,id,art.title,art));
 }
 if(new Set(items.map(x=>x.path)).size!==items.length)throw Error('Duplicate Companion image entry');
 return [device,Object.freeze({deviceIcon:`device-icons/${device}.svg`,sources:modelSources[device],items:Object.freeze(items)})];
})));
export function assetFor(device,kind,id){
 if(!Object.hasOwn(assetManifest,device))return null;
 return assetManifest[device].items.find(x=>x.kind===kind&&x.id===id)??null;
}
export function localAssetURL(device,path){
 const model=Object.hasOwn(assetManifest,device)?assetManifest[device]:null;
 if(!model||!(model.deviceIcon===path||model.items.some(x=>x.path===path&&x.art)))return null;
 return new URL('../'+path,import.meta.url).href;
}
