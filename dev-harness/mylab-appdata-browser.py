"""SYNTHETIC TEST ONLY: actual Chromium My Lab APPDATA IndexedDB transactions."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
root=Path(__file__).resolve().parents[1]
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root)) as server,sync_playwright() as p:
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/generated-lab-storage'
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_RUN','/usr/bin/chromium'),args=['--no-sandbox'])
    ctx=browser.new_context(service_workers='block')
    ctx.route(url,lambda r:r.fulfill(status=200,content_type='text/html',body='<title>Generated My Lab storage</title>'))
    a,b=ctx.new_page(),ctx.new_page()
    for page in (a,b):
        page.goto(url)
        page.evaluate("""async()=>{
          window.labModule=await import('/my-lab/native/mylab-appdata-storage.mjs');
          window.digest='0c'.repeat(32);window.foreign='0d'.repeat(32);
          window.make=(hash,n)=>{const x=new Uint8Array(4138);x.set([77,76,65,80,80,48,48,49]);for(let i=0;i<32;i++)x[8+i]=parseInt(hash.slice(i*2,i*2+2),16);x[40]=1;x[41]=4;const v=new DataView(x.buffer);v.setUint32(46,n,true);x[170]=n;let crc=0;for(const value of x.subarray(46)){crc^=value;for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xa001:0);}v.setUint16(42,crc,true);v.setUint16(44,crc^0xffff,true);return x;};
          window.store=await labModule.openLabStorage(digest);
          window.fail=async f=>{try{await f();return false}catch{return true}};
        }""")
    assert a.evaluate("async()=>{const x=make(digest,5),p=store.write(x,0);x[170]=99;return await p===1&&(await store.read()).bytes[170]===5;}")
    assert b.evaluate("async()=>await fail(()=>store.write(make(digest,6),0))")
    assert b.evaluate("async()=>await fail(()=>store.write(make(foreign,6),1))")
    assert b.evaluate("async()=>{let x=make(digest,6);x[170]^=1;return await fail(()=>store.write(x,1))}")
    assert a.evaluate("async()=>{const kid=await labModule.openLabStorage(digest,indexedDB,'f'.repeat(24));try{return await kid.read()===null&&await kid.write(make(digest,8),0)===1&&(await store.read()).bytes[170]===5}finally{kid.close()}}")
    assert b.evaluate("async()=>{let pending=store.write(make(digest,7),1);store.close();return await fail(()=>pending)}")
    a.evaluate("store.close()")
    a.reload()
    assert a.evaluate("""async()=>{const {openLabStorage}=await import('/my-lab/native/mylab-appdata-storage.mjs');const s=await openLabStorage('0c'.repeat(32));try{const r=await s.read();return r.serial===1&&r.bytes[170]===5}finally{s.close()}}""")
    browser.close()
    print('PASS actual cloud Chromium: 7 generated My Lab APPDATA cases (owned bytes, stale tab, wrong identity, CRC, Kids isolation, late close, cold reopen). No stock or guest proof.')
