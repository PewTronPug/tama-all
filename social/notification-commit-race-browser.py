"""Actual local inbox IDB: ownership/deadline can change at add success."""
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
 b=launch_test_browser(p);a=b.new_page();a.goto(origin+'/social/')
 result=a.evaluate("""async()=>{const m=await import('/social/invite-notifications.mjs'),room='33333333-3333-4333-8333-333333333333',friendId='22222222-2222-4222-8222-222222222222';
  const old=Date.now.bind(Date),mono=performance.now.bind(performance);let wall=old(),monotonic=mono();
  Date.now=()=>wall;Object.defineProperty(performance,'now',{configurable:true,value:()=>monotonic});
  const out=[];const proto=IDBObjectStore.prototype,original=proto.add;
  try{
   for(const [request,mode] of [['11111111-1111-4111-8111-111111111111','owner'],['44444444-4444-4444-8444-444444444444','deadline'],['55555555-5555-4555-8555-555555555555','rewind'],['66666666-6666-4666-8666-666666666666','skew']]){
    let owns=true,fired=false,rejected=false;
    proto.add=function(value,key){const r=original.call(this,value,key);if(this.name==='invites'&&key===request)r.addEventListener('success',()=>{fired=true;if(mode==='owner')owns=false;else if(mode==='deadline')monotonic+=61000;else if(mode==='rewind')wall-=1;else monotonic+=500;},{once:true});return r;};
    try{await m.putIncoming({request,room,friendId,edition:'Land',wallDeadline:wall+60000,monoDeadline:monotonic+60000},()=>owns);}catch{rejected=true;}
    proto.add=original;
    const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('tama-social-inbox-v1');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
    const row=await new Promise((resolve,reject)=>{const r=db.transaction('invites').objectStore('invites').get(request);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});db.close();
    out.push({mode,fired,rejected,absent:row===undefined});
   }
   return out;
  }finally{proto.add=original;Date.now=old;delete performance.now;}
 }""")
 print(LABEL,result,flush=True)
 assert result==[dict(mode='owner',fired=True,rejected=True,absent=True),dict(mode='deadline',fired=True,rejected=True,absent=True),dict(mode='rewind',fired=True,rejected=True,absent=True),dict(mode='skew',fired=True,rejected=True,absent=True)],result
 a.reload();assert a.evaluate("""async()=>{const m=await import('/social/invite-notifications.mjs');return !await m.getIncoming('11111111-1111-4111-8111-111111111111')&&!await m.getIncoming('44444444-4444-4444-8444-444444444444')&&!await m.getIncoming('55555555-5555-4555-8555-555555555555')&&!await m.getIncoming('66666666-6666-4666-8666-666666666666');}""")
 b.close();print('Cold reload has no canceled/expired pending invite.')
