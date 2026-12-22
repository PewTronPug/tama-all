// Distinct route identity for the unreleased native NFC paths. The local JSON
// touch/pack format is not an NFC frame or acceptance fixture.
import {requireProfile,inspectPack,validateTouch} from './fouru-hub.mjs';
export const FOURU_WIRE_PATHS=Object.freeze({
 fouru:Object.freeze({adapterId:'4u-pn512',checkpoint:'4UQ1',profile:'4u-4uq1',catalog:'companion-4u-v1',locked:true,nativeEndpoint:false,fixture:'4U-specific stock PN512 receiver, pack acceptance and 4UQ1 cold reload.'}),
 fouruplus:Object.freeze({adapterId:'fouruplus-pn512',checkpoint:'CCP1',profile:'4uplus-ccp1',catalog:'companion-4uplus-v1',locked:true,nativeEndpoint:false,fixture:'4U+-specific stock NFC receiver and CCP1 cold reload; cannot use 4U checkpoint or pack.'})
});
export function requireFouruWireLock(model,input){
 if(!Object.hasOwn(FOURU_WIRE_PATHS,model))throw Error('Locked: select exact 4U-family model.');
 const p=FOURU_WIRE_PATHS[model];
 if(input?.action!=='touch'||input?.deviceId!==undefined&&input.deviceId!==model||input?.profile!==undefined&&input.profile!==p.profile||input?.checkpoint!==undefined&&input.checkpoint!==p.checkpoint||input?.catalog!==undefined&&input.catalog!==p.catalog)throw Error('Locked: 4U and 4U+ cannot share NFC fixture identity.');
 throw Error('Locked: '+p.fixture);
}
export function runFouruCatalogIsolationChecks(){
 const stamp='SYNTHETIC TEST ONLY',checks=[];
 for(const model of ['fouru','fouruplus']){
  const other=model==='fouru'?'fouruplus':'fouru';let rejected=0;
  try{inspectPack(model,JSON.stringify({model:other,format:requireProfile(other).format,title:'generated',items:[{kind:'food',name:'test'}]}));}catch{rejected++;}
  try{validateTouch(model,{model:other,touches:0,day:'',daily:0,bingo:0,points:0,active:null});}catch{rejected++;}
  try{requireFouruWireLock(model,{action:'touch',deviceId:other,checkpoint:FOURU_WIRE_PATHS[other].checkpoint});}catch{rejected++;}
  checks.push({stamp,model,check:'foreign catalog, touch ledger and NFC route rejected',passed:rejected===3});
 }
 return {stamp,unlocks:false,passed:checks.every(x=>x.passed),checks};
}
