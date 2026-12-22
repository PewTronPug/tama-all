"""Actual browser foreground player adapter with generated worker replies; never stock proof."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start()
 b=launch_test_browser(p,args=['--no-sandbox']);c=b.new_context(service_workers='block');page=c.new_page();page.goto('http://127.0.0.1:'+str(server.server_port)+'/social/')
 result=page.evaluate("""async()=>{
  const {localSmartPlayer}=await import('/smart-local/player-rtc.mjs');const {createPlayObserver}=await import('/social/play-observer.mjs');
  let sequence=0,steps=0,clock=0,manualStarted=false,manualRelease,reported=[],saved=[],boundaries=0,errs=[],eligible=true,holdLive=false,heldLive=null,ops=[];
  const waitFor=async p=>{for(let i=0;i<300&&!p();i++)await new Promise(r=>setTimeout(r,10));if(!p())throw Error('timed out');};
  const pixels=new Uint16Array(128*128);
  const Original=window.Worker;
  class GeneratedWorker {
   postMessage(m){
    ops.push(m.op);
    if(m.op==='open')queueMicrotask(()=>this.onmessage({data:{id:m.id,pendingMs:0}}));
    else if(m.op==='beginAway')queueMicrotask(()=>this.onmessage({data:{id:m.id,pendingMs:100}}));
    else if(m.op==='replay')queueMicrotask(()=>{clock+=100;this.onmessage({data:{id:m.id,pendingMs:0,executedMs:100}});});
    else if(m.op==='step'){
     ++steps;clock+=100;
     // First two native replies repeat the same output sequence. Only the very
     // first image is a painted frame. No duplicate callback can count time.
     if(steps!==2)sequence++;
     const reply={id:m.id,sequence,frame:new Uint16Array(128*128).fill(steps),cycles:steps,displayBusy:false};
     if(holdLive)heldLive=()=>this.onmessage({data:reply});else queueMicrotask(()=>this.onmessage({data:reply}));
    }else if(m.op==='loadManual'){manualStarted=true;manualRelease=()=>{clock+=400;this.onmessage({data:{id:m.id,sequence:++sequence,frame:new Uint16Array(128*128).fill(0xffff),cycles:1000}});};}
    else queueMicrotask(()=>this.onmessage({data:{id:m.id}}));
   }
   terminate(){}
  }
  window.Worker=GeneratedWorker;
  let player;
  const observer=createPlayObserver({clock:()=>clock,wall:()=>100000+clock,interval:1e9,captureAllowed:()=>false,persist:async r=>saved.push(r.ms)});
  const canvas=document.createElement('canvas');document.body.append(canvas);
  const sample={session:{},model:'smart',slot:'generated',edition:'generated',active:true};
  try {
    player=localSmartPlayer({canvas,owns:()=>eligible,onError:e=>errs.push(e.message),onActivityBoundary:()=>{boundaries++;observer.reset();},onFrame:(cycles,source)=>{
      reported.push([cycles,source]);if(source!=='duplicate'&&source!=='manual-duplicate')observer.step({...sample,active:source==='live-step'});
    }});
    await player.open(new ArrayBuffer(1),'generated');player.resume();
    await waitFor(()=>steps>=3);
    // The load pauses the real player adapter, independently of whether the
    // enclosing root's smartPlaying flag happens to remain true.
    const pending=player.loadState(0);await waitFor(()=>manualStarted);
    await observer.flush();const baseline=saved.at(-1)||0,atBoundary=boundaries;
    manualRelease();await pending;player.pause();await observer.flush();
    const after=saved.at(-1)||0;
    const validAwayStart=ops.length;const validAway=await player.suspendForAway();await player.returnFromAway(false);const normalAway=validAway===true&&ops.slice(validAwayStart).join(',')==='checkpoint,beginAway,replay';
    manualStarted=false;const lost=player.loadState(0);await waitFor(()=>manualStarted);const prior=reported.length;const beforePixels=canvas.toDataURL();eligible=false;manualRelease();await lost;const staleManual=reported.length===prior&&canvas.toDataURL()===beforePixels;
    eligible=true;holdLive=true;player.resume();await waitFor(()=>heldLive);const prior2=reported.length;const beforeLive=canvas.toDataURL();eligible=false;heldLive();await new Promise(r=>setTimeout(r,50));const staleLive=reported.length===prior2&&canvas.toDataURL()===beforeLive;
    eligible=true;holdLive=false;player.pause();manualStarted=false;const hanging=player.loadState(0);await waitFor(()=>manualStarted);const opStart=ops.length;const away=player.suspendForAway();eligible=false;manualRelease();await hanging;const awayAck=await away;await player.returnFromAway();const noStaleAway=awayAck===false&&!ops.slice(opStart).includes('checkpoint')&&!ops.slice(opStart).includes('beginAway');
    const result={reported,baseline,after,atBoundary,boundaries,errs,staleManual,staleLive,noStaleAway,normalAway};
    return result;
  }finally{player?.close();window.Worker=Original;}
 }""")
 assert not result['errs'] and result['staleManual'] and result['staleLive'] and result['noStaleAway'] and result['normalAway'],result
 assert [2,'live-step'] not in result['reported'],result
 assert [1000,'manual'] in result['reported'],result
 assert result['baseline']>0 and result['after']==result['baseline'] and result['atBoundary']>0,result
 print(LABEL+' generated Smart worker: duplicate LCD not counted; manual restore excluded, boundary reset retained exact active total; stale live/manual ownership cannot paint, stale suspend cannot write; normal generated RTC resumes. No stock proof.',flush=True);b.close()
