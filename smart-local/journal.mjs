// Smart-only elapsed-time ledger. It never advances the guest itself: a
// positive commit requires an actual Worker receipt and its paired snapshot.
export const SMART_RTC_ABI='smart-sst2-120-v1';
const sha=/^[0-9a-f]{64}$/;
const amount=x=>Number.isSafeInteger(x)&&x>=0;
const maxState=256*1024,maxDelta=256*1024;
function octets(x,max,{empty=false}={}){return x instanceof Uint8Array&&x.byteLength<=max&&(empty||x.byteLength>0);}
function invariant(x){if(!x)throw Error('Invalid Smart RTC checkpoint');}
export function validate(row){
 invariant(row&&sha.test(row.romHash)&&row.abi===SMART_RTC_ABI&&sha.test(row.nativeBase)&&amount(row.rev)&&
   amount(row.cursorMs)&&amount(row.targetMs)&&row.targetMs>=row.cursorMs&&octets(row.machine,maxState)&&octets(row.delta,maxDelta,{empty:true})&&row.delta.length%5===0);
 return row;
}
// Ledger rows are value snapshots, never aliases of live worker memory or
// the caller's mutable receipt. Assertions still use the exact same ABI.
export function ownSmartRtcRow(row){
 const {machine,delta,...metadata}=validate(row);
 return {...structuredClone(metadata),machine:new Uint8Array(machine),delta:new Uint8Array(delta)};
}
export function anchor({romHash,nativeBase,wallMs,machine,delta,rev=0}){
 return ownSmartRtcRow({romHash,nativeBase,abi:SMART_RTC_ABI,rev,cursorMs:wallMs,targetMs:wallMs,machine,delta});
}
export function reopen(old,wallMs,{pause=false}={}){
 validate(old);invariant(amount(wallMs));
 // Never rewind an existing checkpoint. Pause may explicitly discard
 // pending offline elapsed time but never mutate the machine state.
 const until=Math.max(old.targetMs,old.cursorMs,wallMs);
 return ownSmartRtcRow({...old,rev:old.rev+1,cursorMs:pause?until:old.cursorMs,targetMs:until,skippedMs:pause?until-old.cursorMs:0});
}
export function remaining(row){validate(row);return row.targetMs-row.cursorMs;}
export function commitReplay(old,receipt,{maxChunkMs=30_000}={}){
 validate(old);
 invariant(amount(maxChunkMs)&&maxChunkMs>0&&receipt?.rev===old.rev&&receipt?.romHash===old.romHash&&
   receipt?.startMs===old.cursorMs&&amount(receipt.ranMs)&&receipt.ranMs>0&&receipt.ranMs<=remaining(old)&&receipt.ranMs<=maxChunkMs);
 return ownSmartRtcRow({...old,rev:old.rev+1,cursorMs:old.cursorMs+receipt.ranMs,machine:receipt.machine,delta:receipt.delta});
}
export function sameSource(row,{romHash,nativeBase}){
 try{return validate(row).romHash===romHash&&row.nativeBase===nativeBase;}catch{return false;}
}
// Adapter contract: transaction owns one mutable row; replace only when
// the prior revision and identity still match. IndexedDB integration must
// use a single readwrite transaction, not a read plus separate write.
export async function replaceIfCurrent(tx,base,next){
 base=ownSmartRtcRow(base);next=ownSmartRtcRow(next);
 invariant(base.romHash===next.romHash&&base.abi===next.abi&&next.rev===base.rev+1&&
   next.cursorMs>=base.cursorMs&&next.targetMs>=base.targetMs);
 const current=await tx.get(base.romHash);
 if(!sameSource(current,base)||current.rev!==base.rev||current.cursorMs!==base.cursorMs||current.targetMs!==base.targetMs)return false;
 await tx.put(next);return true;
}
