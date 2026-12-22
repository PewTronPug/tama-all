export function comparePartyCapWindows(reference,proposed){
 function topology(t){
  if(!t||t.truncated!==false||t.dropped!==0||!Array.isArray(t.records)||t.records.length!==t.count||t.count>2048)
   throw Error('Incomplete native CAP window.');
  let prev=-1n;
  return t.records.map(r=>{
   if(!/^[0-9]{1,20}$/.test(r?.cycle)||!/^0x40025[0-9a-f]{3}$/.test(r?.address)||
      !['read','write','capture-complete'].includes(r?.event)||BigInt(r.cycle)<prev)
    throw Error('Invalid native CAP event.');
   prev=BigInt(r.cycle);return r.event+':'+r.address;
  });
 }
 const a=topology(reference), b=topology(proposed);
 return Object.freeze({sameTopology:a.length===b.length&&a.every((x,i)=>x===b[i]),
  referenceEvents:a.length,comparisonEvents:b.length,stockScanVerified:false,unlocks:false});
}
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');
export async function runPairedPartyWindows(a,b,windows,live){
 const traces=[];
  for(const p of windows){
   a.startCaptureTrace(p.label);
   for(const m of p.masks){live();a.input(m);b.input(m);a.tick();b.tick();}
   const trace=a.finishCaptureTrace();comparePartyCapWindows(trace,trace);traces.push(trace);
   const fa=a.frame(),fb=b.frame();
   try{
    const ha=await hash(fa),hb=await hash(fb);live();
    if(ha!==hb||(p.frameSha256!==null&&ha!==p.frameSha256))throw Error('Exact reviewed native LCD cue or parity missing.');
   }finally{fa.fill(0);fb.fill(0);}
   const [ca,cb]=await Promise.all([a.captureBaseline(),b.captureBaseline()]);live();
   if(ca.guestStateSha256!==cb.guestStateSha256||ca.flashSha256!==cb.flashSha256||
      Object.keys(ca.diagnostics).some(k=>ca.diagnostics[k]!==cb.diagnostics[k]))throw Error('Native CAP observation changed guest state.');
  }
 return traces;
}
