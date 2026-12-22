"""Exercise actual Pix Worker dispatch; generated core and spy, no stock or scan proof."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CORE = '''
export default async ()=>{};
export function pixCameraExports(){return {};}
export class BrowserCore {
 load(id){this.id=id;} width(){return 128;} height(){return 128;} free(){}
 frame(){return new Uint8Array([this.id]);}
 program_counter(){return 0;} execution_cycles(){return 0n;} input(){} tick(){}
}
'''
CAMERA = '''
export {readPixOpticalDiagnostics} from './pix-virtual-camera.mjs';
export function createPixVirtualCamera(){
 self.postMessage({kind:'generated-camera-created'});
 return {source:'test',photoAvailable:true,setFrame(f){self.postMessage({kind:'generated-frame',length:f?.length??0});},
 shutter(d){self.postMessage({kind:'generated-shutter',down:d});},captureDiagnostics(){return null;},close(){}};
}
'''
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass
    def do_GET(self):
        u=urlsplit(self.path)
        payload=(
          CORE if u.path=='/tests/pix/pkg/pocketpet_wasm.js' else
          CAMERA if u.path=='/tests/pix/pix-virtual-camera.mjs' and u.query else
          '<html></html>' if u.path=='/generated-optical-worker' else None)
        if payload is None:
            return super().do_GET()
        self.send_response(200)
        self.send_header('Content-Type','text/html' if u.path=='/generated-optical-worker' else 'text/javascript')
        self.end_headers()
        self.wfile.write(payload.encode())

with ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=ROOT)) as server,sync_playwright() as p:
    Thread(target=server.serve_forever,daemon=True).start()
    webkit=os.getenv('WEBKIT_RUN')
    engine='Linux WebKit' if webkit else 'Chromium'
    browser=p.webkit.launch(**({'executable_path':webkit} if webkit!='default' else {})) if webkit else p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN','/tmp/chromium'),args=['--no-sandbox'])
    page=browser.new_page()
    page.goto(f'http://127.0.0.1:{server.server_port}/generated-optical-worker')
    result=page.evaluate("""async()=>{
      async function run(modelId){
        const w=new Worker('/tests/pix/pix-worker-engine.mjs',{type:'module'});
        const messages=[];
        const pending=new Map();
        let id=0;
        w.onmessage=({data})=>{
          messages.push(data);
          if(data.kind==='reply'&&pending.has(data.id)){
            const {resolve,reject}=pending.get(data.id);pending.delete(data.id);
            if(data.error)reject(Error(data.error));else resolve(data.out);
          }
        };
        function send(kind,p={}){
          return new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});w.postMessage({kind,id:n,...p});});
        }
        try{
          const boot=await send('init',{modelId,rom:new Uint8Array([0])});
          w.postMessage({kind:'camera',frame:new Uint16Array(192*144)});
          w.postMessage({kind:'shutter',down:true});
          const diagnostic=await send('opticalDiagnostics');
          return {boot,diagnostic,observed:messages.filter(x=>x.kind.startsWith('generated-'))};
        }finally{w.terminate();}
      }
      const {inspectPinnedPixOpticalArtifact:inspect}=await import('/dev-harness/pix-optical-artifact-audit.mjs');
      const bytes=async name=>new Uint8Array(await (await fetch('/tests/pix/pkg/'+name)).arrayBuffer());
      const original=await bytes('pix_fast_bg.wasm'),party=await bytes('pocketpet_wasm_bg.wasm');
      const a=await inspect({model:'pix',bytes:original});
      const b=await inspect({model:'pixparty',bytes:party});
      let crossed=false;
      try{await inspect({model:'pixparty',bytes:original});}catch{crossed=true;}
      return {pix:await run(14),party:await run(15),a,b,crossed};
    }""")
    assert [x['kind'] for x in result['pix']['observed']]==['generated-camera-created','generated-frame','generated-shutter'],result
    assert result['pix']['observed'][1]['length']==192*144,result
    assert result['party']['observed']==[],result
    assert result['party']['diagnostic']['capture'] is None and not result['party']['boot']['photoAlbumAvailable'],result
    assert not any(x['diagnostic']['opticalScanStateConfirmed'] for x in (result['pix'],result['party'])),result
    assert result['crossed'] and result['a']['sha']!=result['b']['sha'],result
    assert result['a']['helperNames']==result['b']['helperNames'] and len(result['a']['helperNames'])==4,result
    assert all(x['instances']==0 and not x['scanReady'] and not x['guestVerified'] for x in [result['a'],result['b']]),result
    print(engine+': exact separate shipped artifacts compile only; generated Worker dispatch routes original Pix but has no Party bridge. No optical/stock pass.')
    browser.close()
