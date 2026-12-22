// Unpublished diagnostic player: no save, no background catch-up.
import {smartCanvas,smartPcm} from './browser-av.mjs';
import {smartDisplayWait} from './display-wait.mjs';
export function localSmartPlayer({canvas,context,destination,onFrame,onError,onDisplayWait=()=>{},onSaveStatus=()=>{}}){
  const worker=new Worker(new URL('./engine-worker.mjs?v=native-generation1',import.meta.url),{type:'module'});
  const output=smartCanvas(canvas);
  const display=smartDisplayWait(onDisplayWait);
  const audio=context&&destination?smartPcm(context,destination):null;
  let pending,id=0,gen=0,scheduled=0,disposed=false,playing=false,mask=0,prev=0,debt=0,epoch=0,lastInput=0,speed=1;
  const changes=[];
  function send(m,transfer=[]){
    if(disposed||pending)return Promise.reject(Error('Smart worker unavailable'));
    return new Promise((resolve,reject)=>{
      const key=id++;
      // Cold start can load the module graph and Wasm over a mobile connection.
      // A running game still detects a stalled step at the original deadline.
      const t=setTimeout(()=>{pending=null;reject(Error(m.op==='open'?'Smart took too long to start. Try Launch again.':'Smart worker timed out'));},m.op==='open'?20000:5000);
      pending={key,resolve,reject,t};
      worker.postMessage({id:key,...m},transfer);
    });
  }
  function settle(m){
    const p=pending;if(!p||p.key!==m.id)return;
    pending=null;clearTimeout(p.t);
    if(m.error)p.reject(Error(m.error));else p.resolve(m);
  }
  worker.onmessage=({data})=>settle(data);
  worker.onerror=()=>{if(pending)settle({id:pending.key,error:'Smart worker stopped'});};
  async function tick(now){
    scheduled=0;if(!playing||disposed||document.hidden)return;
    const current=epoch;
    // Keep a bounded backlog at 2× rather than discarding it when a
    // Worker round trip takes more than 25 ms. Each request still runs
    // no more than 50 ms of real guest instructions.
    if(prev)debt=Math.min(speed===2?150_000:50_000,debt+Math.floor((now-prev)*1000*speed));
    prev=now;
    try{
      if(debt>=1_000){
        const us=Math.min(debt,50_000);debt-=us;
        if(changes.length)mask=changes.shift();
        const m=await send({op:'step',generation:gen,us,mask,muteTransfer:speed!==1});
        if(!disposed&&playing&&!document.hidden&&epoch===current){
          if(m.norSaveError)onSaveStatus(false);
          else if(m.savedNor)onSaveStatus(true);
          if(m.frame){output.present(m.sequence,m.frame);display.frame(m.frame,m.displayBusy);onFrame(m.cycles);}
          if(audio&&speed===1&&m.pcm?.length)audio.push(m.pcm);
        }
      }
    }catch(e){if(!disposed)onError(e);return;}
    if(!disposed&&playing&&!document.hidden&&!scheduled)schedule();
  }
  function schedule(){
    if(scheduled||pending)return;
    if(debt>=1000||(prev&&performance.now()-prev>=17.5)){
      const turn=epoch;
      scheduled=-1;
      queueMicrotask(()=>{
        if(scheduled!==-1)return;
        if(turn!==epoch){scheduled=0;if(!disposed&&playing&&!document.hidden)schedule();return;}
        tick(performance.now());
      });
    }else scheduled=requestAnimationFrame(tick);
  }
  function clearInput(){changes.length=0;mask=lastInput=0;}
  function pause(){clearInput();display.reset();playing=false;epoch++;cancelAnimationFrame(scheduled);scheduled=0;prev=debt=mask=0;audio?.clear();}
  return {
    async open(image,romHash){const r=await send({op:'open',image,romHash},[image]);gen=r.generation;},
    resume(){if(!disposed&&gen){playing=true;schedule();}},
    pause,
    setSpeed(value){
      if(value!==1&&value!==2)throw RangeError('Unsupported Smart speed');
      if(value===speed)return;
      speed=value;epoch++;prev=debt=0;display.reset();audio?.clear();
    },
    input(value){
      const next=value&31;
      if(!playing||next===lastInput)return;
      lastInput=next;display.input(next);
      if(changes.length>=16)changes.splice(0,changes.length);
      changes.push(next);
    },
    clearInput,
    close(){if(disposed)return;pause();disposed=true;if(pending)settle({id:pending.key,error:'Smart session closed'});worker.terminate();}
  };
}
