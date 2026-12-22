export const CARE_REASONS = Object.freeze({
  hungry: 'Hungry — needs food',
  bored: 'Bored — wants to play',
  sick: 'Sick — needs medicine',
  dirty: 'Needs cleaning',
  sleepy: 'Sleepy — turn off the lights',
  attention: 'Calling for attention',
});

export function formatCareAlert(deviceId, deviceName, reason) {
  if (!deviceId || !Object.hasOwn(CARE_REASONS, reason)) return null;
  return { deviceId, deviceName: deviceName || deviceId, reason,
    need: CARE_REASONS[reason], key: `${deviceId}:${reason}` };
}

export function careNotificationTag(alert) {
  return `care-${encodeURIComponent(alert.deviceId)}-${alert.reason}`;
}

export function newCareAlerts(signals, names, lastSent, now, cooldownMs = 15 * 60_000) {
  const result = [];
  for (const [deviceId, reasons] of signals) {
    for (const reason of new Set(reasons)) {
      const alert = formatCareAlert(deviceId, names.get(deviceId), reason);
      if (!alert || now - (lastSent.get(alert.key) ?? -Infinity) < cooldownMs) continue;
      lastSent.set(alert.key, now);
      result.push(alert);
    }
  }
  return result;
}

// One local record per device, shared by the shelf and Pix workspace. Only
// guest-reported reasons are stored; no guessed offline needs or remote data.
export const CARE_LOCAL_PREFIX='tama-all:care-v2:';
export const CARE_OPT_IN='tama-all:care-notifications-v2';
const MAX_CARE_AGE=7*24*60*60_000;
export function parseCareRecord(raw,now=Date.now()){
  try{
    const v=JSON.parse(raw);
    if(!v||v.v!==2||typeof v.deviceId!=='string'||v.deviceId.length>256||!/^[a-z0-9]+:/i.test(v.deviceId)||typeof v.name!=='string'||v.name.length>256||
       !Number.isFinite(v.at)||v.at>now+60_000||now-v.at>MAX_CARE_AGE||!Array.isArray(v.reasons))return null;
    const reasons=[...new Set(v.reasons.filter(r=>Object.hasOwn(CARE_REASONS,r)))];
    const acknowledged=reasons.filter(r=>Array.isArray(v.acknowledged)&&v.acknowledged.includes(r));
    const sent={};for(const r of reasons){const n=v.sent?.[r];if(Number.isFinite(n)&&n<=now+60_000&&n>=0)sent[r]=n;}
    return {v:2,deviceId:v.deviceId,name:v.name,at:v.at,reasons,acknowledged,sent};
  }catch{return null;}
}
export const careRecordKey=id=>CARE_LOCAL_PREFIX+encodeURIComponent(id);
export function saveCareRecord(storage,record,now=Date.now()){
  try{const v=parseCareRecord(JSON.stringify(record),now);if(!v)return false;
    storage.setItem(careRecordKey(v.deviceId),JSON.stringify(v));return true;
  }catch{return false;}
}
export function listCareRecords(storage,now=Date.now()){
  const rows=[];try{
    for(let i=0;i<storage.length&&rows.length<500;i++){
      const k=storage.key(i);if(!k?.startsWith(CARE_LOCAL_PREFIX))continue;
      const row=parseCareRecord(storage.getItem(k),now);if(row&&k===careRecordKey(row.deviceId))rows.push(row);
    }
  }catch{}return rows;
}
export function careNotificationsEnabled(storage){try{return storage.getItem(CARE_OPT_IN)==='yes';}catch{return false;}}
export function setCareNotificationsEnabled(storage,value){try{storage.setItem(CARE_OPT_IN,value?'yes':'no');return true;}catch{return false;}}
