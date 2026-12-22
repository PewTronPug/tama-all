"""Run exact public software-only upstream iD ABI locally using generated data."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from threading import Thread
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
SOFTWARE=Path(os.environ['ID_UPSTREAM_SOFTWARE'])
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass
    def do_GET(self):
        name=urlsplit(self.path).path
        if name in ['/verified-upstream.mjs','/verified-upstream.wasm','/id-fixture-page']:
            payload=('<html></html>'.encode() if name.endswith('page') else (SOFTWARE/('tamaemu.wasm' if name.endswith('wasm') else 'tamaemu.mjs')).read_bytes())
            self.send_response(200)
            self.send_header('Content-Type','text/html' if name.endswith('page') else 'application/wasm' if name.endswith('wasm') else 'text/javascript')
            self.end_headers()
            self.wfile.write(payload)
        else:super().do_GET()
with ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=ROOT)) as server,sync_playwright() as p:
    Thread(target=server.serve_forever,daemon=True).start()
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN','/tmp/chromium'),args=['--no-sandbox'])
    page=b.new_page()
    page.goto(f'http://127.0.0.1:{server.server_port}/id-fixture-page')
    out=page.evaluate("""async()=>{
      const {openUpstreamIdIr}=await import('/dev-harness/id-upstream-ir-browser.mjs');
      const fetchBytes=async path=>new Uint8Array(await (await fetch(path)).arrayBuffer());
      const [binary,glue]=await Promise.all([fetchBytes('/verified-upstream.wasm'),fetchBytes('/verified-upstream.mjs')]);
      const firmware=new Uint8Array(0x400000);
      new DataView(firmware.buffer).setUint32(0,0x00c907fa,true);
      const firmwareSha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',firmware)),x=>x.toString(16).padStart(2,'0')).join('');
      const review={model:'id',variant:'standard-id',firmwareSha256,captureSha256:'1'.repeat(64),peerId:2};
      const args={binary,glue,firmware,review,disposableConsent:true};
      class AliasingBytes extends Uint8Array {slice(){return this.subarray();}}
      const ownedArgs={...args,binary:new AliasingBytes(binary),glue:new AliasingBytes(glue),firmware:new AliasingBytes(firmware)};
      const originalCrypto=globalThis.crypto,descriptor=Object.getOwnPropertyDescriptor(globalThis,'crypto');
      let resume,mark;
      const held=new Promise(r=>resume=r),reached=new Promise(r=>mark=r);
      Object.defineProperty(globalThis,'crypto',{configurable:true,value:{subtle:{async digest(name,bytes){
        const hash=await originalCrypto.subtle.digest(name,bytes);
        if(bytes.byteLength===binary.byteLength){mark();await held;}
        return hash;
      }}}});
      let a;
      try {
        const opening=openUpstreamIdIr(ownedArgs);
        await Promise.race([reached,opening.then(()=>{throw Error('No deferred digest');})]);
        ownedArgs.binary[0]^=1;ownedArgs.glue[0]^=1;ownedArgs.firmware.fill(0xAA,0,4);
        resume();a=await opening;
      } finally {
        resume();Object.defineProperty(globalThis,'crypto',descriptor);
      }
      try{
        const baseline=await a.capture(), b=await openUpstreamIdIr({...args,checkpoint:baseline});
        let same;
        try{const recaptured=await b.capture();same=recaptured.flashSha256===baseline.flashSha256&&recaptured.stateSha256===baseline.stateSha256;}
        finally{b.free();}
        const attached=a.attach(),before=a.stats();
        let blocked=false;try{await a.capture();}catch{blocked=true;}
        a.clock(2000n);
        const staged=a.offer({peer:2,byte:19,at:1000n,duration:300});
        a.release(2000n);
        let wrongRole=false,late=false;
        try{a.offer({peer:7,byte:19,at:2000n,duration:300});}catch{wrongRole=true;}
        try{a.offer({peer:2,byte:19,at:1999n,duration:300});}catch{late=true;}
        const frame=a.frame();
        const after=a.stats(),detached=a.detach(),afterDetach=a.stats();
        let dirtyRefused=false;try{await a.capture();}catch{dirtyRefused=true;}const discard=a.state()==='discard-required'&&!a.attach();
        let rawRefused=false;
        try{await openUpstreamIdIr({...args,checkpoint:new Uint8Array([67,67,80,49])});}catch{rawRefused=true;}
        return {same,attached,before,staged,after,detached,afterDetach,blocked,rawRefused,dirtyRefused,discard,cycles:a.cycles(),model:a.model,wrongRole,late,width:frame.width};
      }finally{a.free();}
    }""")
    assert out['same'] and out['wrongRole'] and out['late'] and out['width']>0 and out['attached'] and out['staged'] and out['blocked'] and out['rawRefused'] and out['detached'] and out['dirtyRefused'] and out['discard'],out
    assert out['before']['enabled']==1 and out['afterDetach']['enabled']==0 and out['cycles']==0 and out['model']=='id',out
    print('Exact pinned original iD ABI in Chromium: generated 4 MiB boot, native IR staging and detach, mounted capture blocked, fresh private native session:',out)
