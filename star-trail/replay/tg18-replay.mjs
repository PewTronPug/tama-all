/* Independent implementation of TG18 phone-record contracts for the local lab.
   No Bluetooth, HTTP, external dependencies, or external game data. */
// Firmware expects the fixed identifier of its phone-side client, not a pet ID.
const hostID=Uint8Array.of(124,104,72,151,117,166,78,153);
const sig=new TextEncoder().encode('TAMAGO');
const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
const control=(n,...extra)=>Uint8Array.of(0xf0,n,...extra);
const sum=b=>b.reduce((a,x)=>(a+x)&0xffff,0);
const eq=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
export const get16=(b,n)=>view(b).getUint16(n,true);
export const get32=(b,n)=>view(b).getUint32(n,true);
export const set16=(b,n,v)=>view(b).setUint16(n,v,true);
export const set32=(b,n,v)=>view(b).setUint32(n,v,true);
export function seal(b){set16(b,b.length-2,sum(b.subarray(0,-2)));return b;}
export function makeRequest(op,cmd,size=258){
  if(![20,21,22].includes(op)||![0,52,54,56].includes(cmd)||size<258||size>0xffff)throw Error('Unsupported request');
  const r=new Uint8Array(size);
  r.set(sig);set32(r,72,size);r[76]=op;r.set(hostID,82);r[94]=cmd;
  set16(r,252,16);r[254]=1;r[255]=4;
  return seal(r);
}
export function checkRecord(b){
  if(b.length<258||!eq(b.subarray(0,6),sig))throw Error('Not a complete TAMAGO record');
  const length=get32(b,72);
  if(length<258 || length>b.length || get16(b,length-2)!==sum(b.subarray(0,length-2)))throw Error('Response record length/checksum mismatch');
  return b.subarray(0,length);
}
// Only stable fields, never log or persist the raw identity.
export function visitorId(b){
  if(b.length<144)throw Error('No visitor identity');
  return Uint8Array.from([82,83,84,85,86,87,88,89,114,115,138,139,142,143],i=>b[i]);
}
export function visitorInfo(record) {
  const b=checkRecord(record);
  if(b.length<1536 || b[95]>1)throw Error('Visit data missing visitor sex/record');
  const character=get32(b,204), parents=get32(b,208);
  if(character<256||character+16>b.length||parents<256||parents+16>b.length)
    throw Error('Visit record has invalid character/parent blocks');
  return {sex:b[95], face:get16(b,character+14), parentCount:get16(b,parents+14), bodyBytes:b.length};
}
function collect(c,f){
  for(let i=0;i<=512;i++){
    const b=c.meets_link_take();
    if(!b.length)return;
    f(b);
  }
  throw Error('Guest notification queue failed to drain');
}
export function tick(c,ms,f=()=>{}){
  if(!Number.isInteger(ms)||ms<0||ms>120000)throw Error('Bad guest wait');
  for(let m=ms;m>0;m-=20){
    c.tick(1000*Math.min(m,20));
    if(c.meets_link_state()===3)throw Error('Guest link overflow; abort and restore the disposable checkpoint');
    collect(c,f);
  }
}
export function key(c,s){
  for(const k of s){
    const mask={A:1,B:2,C:4}[k];
    if(!mask)throw Error('Keys are A/B/C only');
    c.input(mask,0);tick(c,140);c.input(0,0);tick(c,580);
  }
}
export function begin(c){
  if(c.meets_link_state()!==0||!c.meets_link_begin())throw Error('Cannot enable the local TG18 link');
}
export function awaitReady(c,ms=12000){
  for(let t=0;t<ms;t+=100){
    if(c.meets_link_ready())return;
    tick(c,100);
  }
  throw Error('Radio never became ready; check the guest Connection → App → Visit screen');
}
export function exchange(c,record,logger=()=>{}){
  checkRecord(record);
  if(c.meets_link_state()!==1)throw Error('Local link is not live');
  let phase='sending', ack=false, ended=false, out=null, n=0, reaction=0;
  const accept=msg=>{
    if(msg[0]===0xf0 && msg[1]===0x0c && (msg.length===4 || msg.length===8)){
      const count=get16(msg,2);
      logger({tag:'ack',size:count});
      if(count===512)return;
      if(count>0 && count<record.length)throw Error('Guest accepted only '+count+' request bytes');
      ack=true;return;
    }
    if(phase!=='reading'){logger({tag:'out-of-phase',length:msg.length});return;}
    if(msg[0]===0xf0 && msg[1]===0x0d && (msg.length===4 || msg.length===8)){
      if(out)throw Error('Duplicate reply header');
      const size=get16(msg,2);
      if(size===0)throw Error('Empty reply header');
      out=new Uint8Array(size);
      logger({tag:'reply-header',size});
      return;
    }
    if(msg[0]===0xf0 && [0x4d,0x5c].includes(msg[1]) && msg.length<=8){
      if(!out||n!==out.length)throw Error('Early reply terminator');
      ended=true;return;
    }
    if(!out||ended)throw Error('Unexpected unframed guest notification');
    const remaining=out.length-n;
    if(msg.length>remaining && (remaining<1||msg.length!==20||n%20))
      throw Error('Reply exceeds declared size');
    const amount=Math.min(remaining,msg.length);
    out.set(msg.subarray(0,amount),n);n+=amount;
  };
  const pace=ms=>{tick(c,ms,accept); reaction+=ms;};
  const send=frame=>{
    for(let retry=0;retry<100;retry++){
      const ok=c.meets_link_send(frame);
      if(ok===1)return;
      if(ok<0)throw Error('TG18 radio refused packet');
      pace(20);
    }
    throw Error('TG18 radio stayed backpressured');
  };
  pace(500);send(control(0x8d));pace(60);
  for(let offset=0;offset<record.length;offset+=20){
    send(record.subarray(offset,offset+20));pace(20);
  }
  pace(60);send(control(0xcd));
  reaction=0;
  while(!ack && reaction<1500)pace(20);
  if(ack)pace(500);
  phase='reading';send(control(0x8e,0x0d));
  reaction=0;
  while(!ended && reaction<30000)pace(20);
  if(!ended)throw Error('No complete response within the guest deadline');
  if(out.length>=6 && eq(out.subarray(0,6),sig))checkRecord(out);
  return out;
}
export function disconnect(c){
  for(let t=0;t<5000;t+=100){
    if(c.meets_link_disconnect())return;
    tick(c,100);
  }
  throw Error('Guest radio did not become idle for disconnect');
}
export function commit(c){
  for(let t=0;t<4000;t+=100){
    if(c.meets_link_commit())return;
    tick(c,100);
  }
  throw Error('Guest radio could not finish disconnect');
}
export function visit(c,log){
  const intro=checkRecord(exchange(c,makeRequest(20,0),log));
  const v=exchange(c,makeRequest(20,52),log);
  return {visitor:visitorId(intro),visit:visitorInfo(v)};
}
export function returnHome(c,expected,log){
  const intro=checkRecord(exchange(c,makeRequest(21,0),log));
  if(!eq(visitorId(intro),expected))throw Error('Return identity differs from the visitor');
  return exchange(c,makeRequest(21,54),log);
}
export function marry(c,expected,proposal,log){
  const intro=checkRecord(exchange(c,makeRequest(22,0),log));
  if(!eq(visitorId(intro),expected))throw Error('Proposal identity differs from the visitor');
  if(proposal.length!==39334||proposal[76]!==22||proposal[94]!==56)throw Error('Unexpected proposal frame');
  return exchange(c,proposal,log);
}
