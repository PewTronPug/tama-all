"""Private isolated native Color ABI in Chromium, generated firmware and no stock."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
with ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=ROOT)) as server,sync_playwright() as p:
    Thread(target=server.serve_forever,daemon=True).start()
    origin=f'http://127.0.0.1:{server.server_port}'
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN','/tmp/chromium'),args=['--no-sandbox'])
    page=b.new_page()
    page.route(f'{origin}/isolated-color-abi',lambda r:r.fulfill(content_type='text/html',body='<html></html>'))
    page.goto(f'{origin}/isolated-color-abi')
    result=page.evaluate("""async()=>{
      const {openColorIrDisposable}=await import('/dev-harness/color-ir-browser-runtime.mjs');
      const binary=new Uint8Array(await (await fetch('/dev-harness/color-ir-native-disposable.wasm')).arrayBuffer());
      const firmware=new Uint8Array(0x800000);
      new DataView(firmware.buffer).setUint32(0x400000,0x02000400,true);
      const firmwareSha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',firmware)),x=>x.toString(16).padStart(2,'0')).join('');
      const rows=[];
      for(const model of ['ps','idl']){
         const c=await openColorIrDisposable({binary,firmware,review:{model,firmwareSha256},disposableConsent:true});
         try{
           const wrong=c.attach(model==='ps'?{contextPointer:256}:{modeFlag:256});
           const right=c.attach(model==='ps'?{modeFlag:256}:{contextPointer:256});
           let blocked=false;try{c.capture();}catch{blocked=true;}
           rows.push({model,wrong,right,blocked,state:c.state(),offered:c.offer(new Uint8Array([7])),
             cycles:String(c.cycles()),detached:c.detach(),guestVerified:c.guestVerified});
         }finally{c.free();}
      }
      return rows;
    }""")
    assert result==[dict(model=m,wrong=False,right=True,blocked=True,state='not-armed',offered=False,cycles='0',detached=True,guestVerified=False)
                   for m in ('ps','idl')],result
    print('Chromium actual P’s/iD L isolated Color WASM, distinct native edition-bound attach, unarmed/active-save refusal; generated firmware at zero cycles.')
