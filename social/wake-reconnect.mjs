import {EDITIONS} from './peer-link.mjs';
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(x);
const pin=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{43}$/.test(x);
function matches(row,review){const r=row?.routing;return row?.wakeOnly===true&&row.status==='pending'&&row.action==='playdate'&&row.itemId===null&&row.id===review.id&&row.room===review.room&&row.friendId===review.friendId&&row.edition===review.edition&&row.receivedAt===review.receivedAt&&row.expires===review.expires&&r?.ownerId===review.ownerId&&r?.ownerFingerprint===review.ownerFingerprint&&r?.friendFingerprint===review.friendFingerprint&&r?.policyRevision===review.policyRevision;}
export function snapshotWake(row,{wall=Date.now(),mono=performance.now()}={}){
 const r=row?.routing;if(!r||!uuid(row.id)||!uuid(row.room)||!uuid(row.friendId)||!uuid(r.ownerId)||row.friendId===r.ownerId||!pin(r.ownerFingerprint)||!pin(r.friendFingerprint)||!Number.isSafeInteger(r.policyRevision)||r.policyRevision<1||!EDITIONS.includes(row.edition)||!Number.isSafeInteger(row.receivedAt)||!Number.isSafeInteger(row.expires)||!Number.isFinite(wall)||!Number.isFinite(mono)||row.receivedAt>wall||row.expires<=wall||row.expires-row.receivedAt>60000)return null;
 const review=Object.freeze({id:row.id,room:row.room,friendId:row.friendId,edition:row.edition,receivedAt:row.receivedAt,expires:row.expires,ownerId:r.ownerId,ownerFingerprint:r.ownerFingerprint,friendFingerprint:r.friendFingerprint,policyRevision:r.policyRevision,openedWall:wall,openedMono:mono,monoDeadline:mono+row.expires-wall});
 return matches(row,review)?review:null;
}
export function wakeReviewCurrent(review,{wall=Date.now(),mono=performance.now()}={}){return !!review&&Number.isFinite(wall)&&Number.isFinite(mono)&&wall>=review.openedWall&&wall<review.expires&&mono>=review.openedMono&&mono<review.monoDeadline;}
export async function verifyWakeReview(review,{readRow,readState,readFingerprint,owns=()=>true,clocks=()=>({wall:Date.now(),mono:performance.now()})}){
 const current=()=>owns()&&wakeReviewCurrent(review,clocks());
 const policy=s=>s?.profile?.id===review.ownerId&&s.revision===review.policyRevision&&!s.blocked?.[review.friendId]&&s.friends?.[review.friendId]?.playdates===true&&s.friends[review.friendId].proof?.fingerprint===review.friendFingerprint;
 try{if(!current()||!matches(await readRow(review.id),review)||!current()||!policy(await readState())||!current())return false;
  if(await readFingerprint(review.ownerId,current)!==review.ownerFingerprint||!current()||!matches(await readRow(review.id),review)||!current())return false;
  if(!policy(await readState())||!current())return false;
  return await readFingerprint(review.ownerId,current)===review.ownerFingerprint&&current();
 }catch{return false;}
}
