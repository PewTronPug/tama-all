"""Generated isolated original 4U/4U+ browser ABI, not actual RF."""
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
    page.route(f'{origin}/isolated-nfc-abi',lambda r:r.fulfill(content_type='text/html',body='<html></html>'))
    page.goto(f'{origin}/isolated-nfc-abi')
    result=page.evaluate("""async()=>{
      const {openDisposableNfcPane}=await import('/dev-harness/nfc-pane-browser.mjs');
      const firmware=new Uint8Array(0x800000);
      new DataView(firmware.buffer).setUint32(0x400000,0x02000200,true);
      const firmwareSha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',firmware)),x=>x.toString(16).padStart(2,'0')).join('');
      const rows=[];
      for(const [model,format] of [['fouru','4UQ1'],['fouruplus','CCP1']]){
        const binary=new Uint8Array(await (await fetch('/dev-harness/'+model+'-pn512-native-disposable.wasm')).arrayBuffer());
        const s=await openDisposableNfcPane({binary,firmware,review:{model,format,firmwareSha256,traceSha256:'1'.repeat(64)},disposableConsent:true});
        try{
          const begun=s.begin(),tx=s.take(),rx=s.offer(1,Uint8Array.of(7));
          let blocked=false;try{s.capture();}catch{blocked=true;}
          rows.push({model,format,begun,tx,rx,blocked,finished:s.finish(),rfVerified:s.rfVerified});
        }finally{s.free();}
      }
      return rows;
    }""")
    assert result==[dict(model=m,format=f,begun=True,tx=None,rx=False,blocked=True,finished=True,rfVerified=False)
                   for m,f in [('fouru','4UQ1'),('fouruplus','CCP1')]],result
    print('Chromium actual independent 4U/4U+ isolated host UART pane, no unsolicited RX/TX or attached save, no RF.')
