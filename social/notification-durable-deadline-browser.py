"""Actual local inbox DB, generated monotonic/wall clock and delayed transaction."""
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
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 b=launch_test_browser(p);ctx=b.new_context(service_workers='block');a=ctx.new_page();a.goto(origin+'/social/')
 result=a.evaluate("""async()=>{
 const m=await import('/social/invite-notifications.mjs'),key='11111111-1111-4111-8111-111111111111',second='44444444-4444-4444-8444-444444444444',third='55555555-5555-4555-8555-555555555555',fourth='66666666-6666-4666-8666-666666666666',fifth='77777777-7777-4777-8777-777777777777',room='33333333-3333-4333-8333-333333333333',friendId='22222222-2222-4222-8222-222222222222';const real=Date.now,base=real();let now=base;Date.now=()=>now;
 const invite=(request,wallDeadline,monoDeadline)=>({request,edition:'Land',room,friendId,wallDeadline,monoDeadline});
 try{
  let expired=false;try{await m.putIncoming(invite(key,base-1,performance.now()+5000));}catch{expired=true;}
  let monoExpired=false;try{await m.putIncoming(invite(fourth,base+60000,performance.now()-1));}catch{monoExpired=true;}
  const clamped=await m.putIncoming(invite(fifth,base+60000,performance.now()+5000));const monoClamped=clamped.expires-base>0&&clamped.expires-base<=5000;now=base-1;const rollbackVisible=!!await m.getIncoming(fifth);now=base;
  const original=invite(second,base+1000,performance.now()+60000);const admitted=await m.putIncoming(original);now=base+1001;const after=await m.getIncoming(second);now=base+500;const resurrected=!!await m.getIncoming(second);
  now=base;const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('tama-social-inbox-v1');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  // Hold an actual IDB writer, while putIncoming enters async DB access.
  let unhold=false,started=false;const done=new Promise(resolve=>{const tx=db.transaction('invites','readwrite'),s=tx.objectStore('invites');tx.oncomplete=resolve;function spin(){const r=s.get('hold');r.onsuccess=()=>{started=true;if(!unhold)spin();};}spin();});
  while(!started)await new Promise(r=>setTimeout(r,0));
  const delayed=m.putIncoming(invite(third,base+1000,performance.now()+60000)).then(()=>false,()=>true);
  now=base+1001;unhold=true;await done;db.close();const delayedRejected=await delayed;
  return {expired,monoExpired,monoClamped,rollbackVisible,resurrected,admittedExpires:admitted.expires-base,after:!!after,delayedRejected,pendingDelayed:!!await m.getIncoming(third)};
 }finally{Date.now=real;}
 }""")
 assert result==dict(expired=True,monoExpired=True,monoClamped=True,rollbackVisible=False,resurrected=False,admittedExpires=1000,after=False,delayedRejected=True,pendingDelayed=False),result
 b.close();print(LABEL+': actual IndexedDB preserves authoritative invite deadline, rejects already expired or held transaction past deadline; no OS or stock proof.',flush=True)
