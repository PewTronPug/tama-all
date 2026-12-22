import {test} from 'node:test';
import assert from 'node:assert/strict';
import {formatCareAlert,newCareAlerts,parseCareRecord,saveCareRecord,listCareRecords,careRecordKey,careNotificationsEnabled,setCareNotificationsEnabled,CARE_LOCAL_PREFIX} from '../care-alerts.mjs';
const makeStorage=()=>{const map=new Map();return {get length(){return map.size},key:i=>[...map.keys()][i],getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};};
const now=1700000000000;
const record={v:2,deviceId:'paradise:test',name:'Test pet',at:now,reasons:['hungry','hungry','sick','invented'],acknowledged:['sick','invented'],sent:{hungry:now-1,sick:now+999999}};
test('exact local observed care state survives reload and rejects wrong records',()=>{
 const storage=makeStorage();assert(saveCareRecord(storage,record,now));
 const rows=listCareRecords(storage,now);assert.deepEqual(rows,[{v:2,deviceId:record.deviceId,name:'Test pet',at:now,reasons:['hungry','sick'],acknowledged:['sick'],sent:{hungry:now-1}}]);
 storage.setItem(CARE_LOCAL_PREFIX+'other',JSON.stringify(record));assert.equal(listCareRecords(storage,now).length,1);
 assert.equal(parseCareRecord(JSON.stringify({...record,deviceId:'invalid'}),now),null);
 assert.equal(parseCareRecord(JSON.stringify({...record,at:now-8*86400000}),now),null);
 storage.removeItem(careRecordKey(record.deviceId));assert.equal(listCareRecords(storage,now).length,0);
});
test('explicit notification opt-in separate from care state and cooldown',()=>{
 const storage=makeStorage();assert(!careNotificationsEnabled(storage));assert(setCareNotificationsEnabled(storage,true));assert(careNotificationsEnabled(storage));setCareNotificationsEnabled(storage,false);assert(!careNotificationsEnabled(storage));
 const names=new Map([['a','A']]);const sent=new Map(),signals=new Map([['a',['hungry','unknown','hungry']]]);
 assert.equal(newCareAlerts(signals,names,sent,now).length,1);assert.equal(newCareAlerts(signals,names,sent,now+100).length,0);assert.equal(newCareAlerts(signals,names,sent,now+900001).length,1);assert.equal(formatCareAlert('a','A','unknown'),null);
});
