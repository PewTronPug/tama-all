"""Generated full Plus Color browser GPIO pulse endpoint; no stock."""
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
    page.route(f'{origin}/isolated-plus-gpio',lambda r:r.fulfill(content_type='text/html',body='<html></html>'))
    page.goto(f'{origin}/isolated-plus-gpio')
    result=page.evaluate("""async()=>{
      const {openDisposablePlusGpio}=await import('/dev-harness/plus-color-gpio-browser-runtime.mjs');
      const binary=new Uint8Array(await (await fetch('/dev-harness/plus-color-gpio-native-disposable.wasm')).arrayBuffer());
      const firmware=new Uint8Array(0x400000);
      new DataView(firmware.buffer).setUint32(0,0x00c00400,true);
      const firmwareSha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',firmware)),x=>x.toString(16).padStart(2,'0')).join('');
      const s=await openDisposablePlusGpio({binary,firmware,review:{model:'pluscolor',firmwareSha256,traceSha256:'1'.repeat(64)},disposableConsent:true});
      try{
        const wrong=s.schedule([{at:0n,high:false},{at:10n,high:true}]);
        const queued=s.schedule([{at:2n,high:false},{at:10n,high:true}]);
        let blocked=false;try{s.capture();}catch{blocked=true;}
        return {wrong,queued,blocked,observed:s.observed(),aborted:s.abort(),state:s.state(),stockVerified:s.stockVerified};
      }finally{s.free();}
    }""")
    assert result==dict(wrong=False,queued=True,blocked=True,observed=0,aborted=True,state='discard-required',stockVerified=False),result
    print('Chromium actual isolated Plus Color GPIO endpoint: stale refused, scheduled bounded input, saved state blocked, abort quarantines. Generated only.')
