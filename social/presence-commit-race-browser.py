"""Actual local presence DB with ownership lost at IndexedDB put success."""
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
 result=a.evaluate("""async()=>{const m=await import('/social/presence.mjs'),oldId='11111111-1111-4111-8111-111111111111',newId='22222222-2222-4222-8222-222222222222';
  await m.noteSeen(oldId,'direct',()=>true);const baseline=(await m.readSeen())[oldId];
  let owns=true,fired=false,rejected=false;const proto=IDBObjectStore.prototype,orig=proto.put;
  proto.put=function(value,key){const r=orig.call(this,value,key);if(this.name==='seen'&&key===newId)r.addEventListener('success',()=>{owns=false;fired=true;},{once:true});return r;};
  try{await m.noteSeen(newId,'relay',()=>owns);}catch{rejected=true;}finally{proto.put=orig;}
  const after=await m.readSeen();const original=Date.now;let rewound;
  try{Date.now=()=>baseline.at-1000;rewound=await m.noteSeen(oldId,'relay',()=>true);}finally{Date.now=original;}
  const final=await m.readSeen();return {fired,rejected,newAbsent:after[newId]===undefined,baselineSame:JSON.stringify(after[oldId])===JSON.stringify(baseline),
    rewindRefused:rewound===false&&JSON.stringify(final[oldId])===JSON.stringify(baseline)};
 }""")
 print(LABEL,result,flush=True);assert result==dict(fired=True,rejected=True,newAbsent=True,baselineSame=True,rewindRefused=True),result
 a.reload();assert a.evaluate("""async()=>!(await (await import('/social/presence.mjs')).readSeen())['22222222-2222-4222-8222-222222222222']""")
 b.close();print('Cold reload preserved only authorized prior presence.')
