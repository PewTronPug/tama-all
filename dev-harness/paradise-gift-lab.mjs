// Private disposable My Lab -> Paradise UART exercise. No network, reader,
// save writer, retail claims, or alternate ROM/key preparation path.
import {inspectParadiseNativeWire,checkParadiseNativeSession,proveParadiseNativeQuiet} from "./paradise-link-quiet.mjs";
import {nativeByteLength} from "./native-byte-length.mjs";
const SLICE_US=1000;
// The native 16-byte hardware FIFO is NOT the host drain. The exact
// BrowserCore wire_rx accepts up to 2048 host bytes, with an 8192-byte rx_in cap.
const MAX_HOST_FRAME=2048,MAX_HOST_QUEUE=8192;
const required=['tick','wire_clear','wire_take','wire_rx'];
const laneOK=lane=>lane&&required.every(name=>typeof lane[name]==='function');

export function openParadiseGiftCable(lab,paradise,{requireNativeQuiet=false}={}){
  if(lab===paradise||!laneOK(lab)||!laneOK(paradise))throw Error('Two independent UART-enabled BrowserCore guests are required.');
  let state='opening',rounds=0,labBytes=0,paradiseBytes=0,beforeA,beforeB,lastA,lastB;
  if(requireNativeQuiet){for(const lane of [lab,paradise]){const p=inspectParadiseNativeWire(lane);if(p.rxFifo+p.rxHost+p.txFifo+p.txHost)throw Error('Pre-existing pending UART bytes; discard rather than force quiet.');}}
  function clear(){
    let cleared=true;
    for(const guest of [lab,paradise])try{cleared=guest.wire_clear()===true&&cleared;}catch{cleared=false;}
    return cleared;
  }
  function close(){
    if(state==='closed')return;
    state='closed';
    if(!clear())throw Error('UART cleanup failed; discard both disposable guests.');
  }
  if(!clear()){state='closed';throw Error('UART could not be attached; discard both disposable guests.');}
  state='attached';
  if(requireNativeQuiet){try{beforeA=lastA=inspectParadiseNativeWire(lab);beforeB=lastB=inspectParadiseNativeWire(paradise);}catch(error){close();throw error;}}
  function checkSessions(){if(requireNativeQuiet){lastA=checkParadiseNativeSession(lab,beforeA,lastA);lastB=checkParadiseNativeSession(paradise,beforeB,lastB);}}
  function take(guest){
    const bytes=guest.wire_take();
    const n=nativeByteLength(bytes);if(n<0||n>MAX_HOST_FRAME)throw Error('Unexpected UART output; abort rather than dropping bytes.');
    return new Uint8Array(bytes);
  }
  function step(count=1){
    if(state!=='attached')throw Error('The gift cable is closed.');
    if(!Number.isSafeInteger(count)||count<1||count>1000)throw Error('Use 1–1000 rounds per explicit step.');
    try{
      for(let i=0;i<count;i++){
        checkSessions();
        if(lab.tick(SLICE_US)!==undefined||paradise.tick(SLICE_US)!==undefined)throw Error('Expected synchronous void UART guest advance.');
        checkSessions();
        const queuedA=lastA,queuedB=lastB;
        if(requireNativeQuiet&&(queuedA.txHost>MAX_HOST_FRAME||queuedB.txHost>MAX_HOST_FRAME||
           queuedA.rxHost+queuedB.txHost>MAX_HOST_QUEUE||queuedB.rxHost+queuedA.txHost>MAX_HOST_QUEUE))
          throw Error('Native UART host queue would saturate; discard both without partial delivery.');
        const toParadise=take(lab),toLab=take(paradise);
        if(requireNativeQuiet&&(toParadise.length!==queuedA.txHost||toLab.length!==queuedB.txHost))
          throw Error('Native UART host drain length mismatch; discard both without partial delivery.');
        checkSessions();
        if(requireNativeQuiet&&(lastA.txHost||lastB.txHost||lastA.rxHost!==queuedA.rxHost||lastB.rxHost!==queuedB.rxHost))
          throw Error('Native UART changed during host drain; discard both without partial delivery.');
        if(toParadise.length&&paradise.wire_rx(toParadise)!==true)throw Error('Paradise UART saturated.');
        if(toLab.length&&lab.wire_rx(toLab)!==true)throw Error('My Lab UART saturated.');
        checkSessions();
        if(requireNativeQuiet&&(lastA.rxHost!==queuedA.rxHost+toLab.length||lastB.rxHost!==queuedB.rxHost+toParadise.length||
           lastA.consumed!==queuedA.consumed||lastB.consumed!==queuedB.consumed))
          throw Error('Native UART host offered bytes mismatch; discard both instead of claiming delivery.');
        rounds++;labBytes+=toParadise.length;paradiseBytes+=toLab.length;
      }
    }catch(error){close();throw error;}
    return report();
  }
  function report(){return Object.freeze({rounds,labBytes,paradiseBytes,attached:state==='attached'});}
  function sealQuiet(){if(state!=='attached'||!requireNativeQuiet)throw Error('Native quiet evidence unavailable.');return proveParadiseNativeQuiet({a:lab,b:paradise,beforeA,beforeB,lastA,lastB,aToB:labBytes,bToA:paradiseBytes});}
  return Object.freeze({step,close,report,sealQuiet});
}

// Native LCD/menu observations must be human-reviewed; an injected callback or
// generated guest must never certify itself as an actual retail transfer.
export const PARADISE_GIFT_EDITIONS=Object.freeze(['land','water','sky','neon-planets','jade-forest','tropics','glacier']);
const validHash=value=>typeof value==='string'&&/^[0-9a-f]{64}$/.test(value);
export async function exerciseParadiseGift({lab,paradise,fixture,signal,identify,prove,continueGift,
  snapshotBaseline,reopenReceiver,restoreBaseline,dispose}={}){
  let cable,reopened,restored;
  const edition=fixture?.edition,revision=fixture?.revision,labSha256=fixture?.labSha256,paradiseSha256=fixture?.paradiseSha256;
  const current=()=>{if(signal?.aborted)throw Error('Gift exercise canceled; discard disposable state.');};
  const identity=async(guest,role)=>{
    current();const actual=await identify(guest,role);current();
    const wanted=role==='mylab'?labSha256:paradiseSha256;
    if(actual?.sha256!==wanted||actual.role!==role||
      role==='paradise'&&(actual.edition!==edition||actual.revision!==revision))
      throw Error('Disposable guest identity does not match the selected edition/revision fixture.');
  };
  const observe=async(guest,phase)=>{
    current();const result=await prove(guest,phase);current();return result;
  };
  try{
    if(!PARADISE_GIFT_EDITIONS.includes(edition)||typeof revision!=='string'||!revision.trim()||
      !validHash(labSha256)||!validHash(paradiseSha256)||
      ![identify,prove,continueGift,snapshotBaseline,reopenReceiver,restoreBaseline,dispose].every(callback=>typeof callback==='function'))
      throw Error('Select one recognized edition and exact local fixture identity plus native observe/reload/rollback callbacks.');
    await identity(lab,'mylab');await identity(paradise,'paradise');
    const before=await observe(paradise,'before');
    if(before?.homemadeBonnetCount!==0)throw Error('Require an empty Homemade Bonnet baseline by native menu observation.');
    const baseline=await snapshotBaseline(paradise);current();
    const baselineHash=baseline?.sha256;
    if(!validHash(baselineHash))throw Error('An exact disposable baseline checkpoint digest is required.');
    cable=openParadiseGiftCable(lab,paradise,{requireNativeQuiet:true});
    await continueGift({lab,paradise,step:count=>{current();return cable.step(count);}});current();
    const wire=cable.report();
    if(!wire.labBytes||!wire.paradiseBytes)throw Error('No bidirectional native traffic.');
    const after=await observe(paradise,'after');
    if(after?.homemadeBonnetCount!==1||after.color!=='red')throw Error('Exactly one red Homemade Bonnet must appear in the native Download List.');
    const quiet=cable.sealQuiet();cable.close();
    reopened=await reopenReceiver(paradise);current();
    if(!reopened||reopened===paradise||reopened===lab)throw Error('Reload into a fresh disposable Paradise instance.');
    await identity(reopened,'paradise');
    const reloaded=await observe(reopened,'reloaded');
    if(reloaded?.homemadeBonnetCount!==1||reloaded.color!=='red')throw Error('The exact gift was not observed after reload.');
    const displaced=await snapshotBaseline(reopened);current();
    const displacedHash=displaced?.sha256;
    if(!validHash(displacedHash)||displacedHash===baselineHash)throw Error('Record the distinct displaced post-gift native checkpoint before rollback.');
    const recovery=await restoreBaseline({baseline,displaced,reopened});
    restored=recovery?.guest;current();
    if(!restored||[paradise,lab,reopened].includes(restored)||recovery?.appliedSha256!==baselineHash||
       recovery?.retainedDisplacedSha256!==displacedHash)
      throw Error('Rollback must reopen exact baseline in a separate guest and retain the displaced checkpoint.');
    await identity(restored,'paradise');
    const rolledBack=await observe(restored,'rolled-back');
    if(rolledBack?.homemadeBonnetCount!==0)throw Error('Gift was still present after rollback.');
    return Object.freeze({targetEdition:edition,revision,wire,quiet,observations:'before/after/fresh reload/fresh rollback supplied',
      guestVerified:false,unlocks:false,status:'REQUIRES INDEPENDENT RETAIL REVIEW'});
  }finally{
    try{cable?.close();}finally{if(typeof dispose==='function')await dispose({lab,paradise,reopened,restored});}
  }
}
