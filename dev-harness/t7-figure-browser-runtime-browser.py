"""Generated real native browser figure insert/eject/cold restore; no stock."""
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
    page.route(f'{origin}/isolated-figure-abi',lambda r:r.fulfill(content_type='text/html',body='<html></html>'))
    page.goto(f'{origin}/isolated-figure-abi')
    result=page.evaluate("""async()=>{
      const {openDisposableTamaGoFigure}=await import('/dev-harness/t7-figure-browser-runtime.mjs');
      const binary=new Uint8Array(await (await fetch('/dev-harness/t7-figure-native-disposable.wasm')).arrayBuffer());
      const firmware=new Uint8Array(655360),media=Uint8Array.of(7,9);
      new DataView(firmware.buffer).setUint16(0x3ffc,0x4000,true);
      const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
      const review={model:'tamago',firmwareSha256:await sha(firmware),figureSha256:await sha(media),captureSha256:'2'.repeat(64),figureType:1};
      const open=()=>openDisposableTamaGoFigure({binary,firmware,review,disposableConsent:true});
      const a=await open(),b=await open();
      try{
        const baseline=await a.capture(),r=a.revision(),inserted=await a.insert(media,r);
        let blocked=false;try{await a.capture();}catch{blocked=true;}
        const refusedReplacement=!await a.insert(media,a.revision()), ejected=a.eject(a.revision());
        const checkpoint=await a.capture();await b.restore(checkpoint);
        return {inserted,blocked,refusedReplacement,ejected,exact:await sha(await b.capture())===await sha(baseline),guestVerified:a.guestVerified};
      }finally{a.free();b.free();}
    }""")
    assert result==dict(inserted=True,blocked=True,refusedReplacement=True,ejected=True,exact=True,guestVerified=False),result
    print('Chromium actual isolated native Tama-Go ABI: insert, mounted-state checkpoint and replacement refuse, eject, exact fresh T7P1 restore. Generated only.')
