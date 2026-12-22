"""Generated native Link Room UART telemetry on actual browser engines; no ROMs."""
import os, threading
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from playwright.sync_api import sync_playwright
root = Path(__file__).resolve().parent
class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path=='/':
            self.send_response(200);self.send_header('Content-Type','text/html');self.end_headers();self.wfile.write(b'<!doctype html><title>Generated UART only</title>');return
        super().do_GET()
with ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(root))) as server:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        for name in os.environ.get('TAMA_ENGINES','chromium,webkit').split(','):
            options = {'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if name=='chromium' and os.environ.get('CHROMIUM_RUN') else {}
            browser=getattr(p,name).launch(**options)
            try:
                page=browser.new_page()
                page.goto(f'http://127.0.0.1:{server.server_port}/')
                result=page.evaluate("""async()=>{
                  const {openGeneratedLinkRoomEpoch:open}=await import('/paradise-link-epoch.mjs');
                  const binary=new Uint8Array(await(await fetch('/paradise-link-epoch-generated.wasm')).arrayBuffer());
                  const receipts=[];
                  const {inspectParadiseNativeWire:inspect,checkParadiseNativeSession:check,proveParadiseNativeQuiet:prove}=await import('/paradise-link-quiet.mjs');
                  const expect=(value,wanted)=>{if(value!==wanted)throw Error(JSON.stringify({value,wanted}));};
                  for(const model of ['paradise','mylab']){
                    const p=await open({model,binary}),q=await open({model,binary});
                    try{
                      expect(p.connect()&&q.connect(),true);
                      const beforeP=inspect(p),beforeQ=inspect(q);
                      expect(p.writeGuest(0)&&p.advance(3000),true);
                      expect(String(p.take()),'0');expect(q.offer(0)&&q.advance(0),true);expect(q.readGuest(),0);
                      const quiet=prove({a:p,b:q,beforeA:beforeP,beforeB:beforeQ,aToB:1,bToA:0});
                      expect(quiet.sessionEpochUnchanged,true);expect(quiet.losslessVerified,false);
                      const reject=fn=>{let failed=false;try{fn()}catch{failed=true}expect(failed,true);};
                      expect(q.offer(9),true);const preloaded=inspect(q);expect(q.advance(0),true);expect(q.readGuest(),9);
                      reject(()=>prove({a:p,b:q,beforeA:inspect(p),beforeB:preloaded,aToB:1,bToA:0}));
                      expect(p.discardCase(3),true);reject(()=>check(p,beforeP));
                      const next=inspect(p);expect(p.writeGuest(22)&&p.discardCase(1),true);expect(p.wire_discard_status()[1],1n);reject(()=>check(p,next));
                      reject(()=>check(q,beforeP));
                      receipts.push({model,quiet,epoch:String(p.wire_session_epoch()[1]),stamp:p.stamp});
                    }finally{p.free();q.free();}
                  }
                  return receipts;
                }""")
                assert len(result)==2
                print(name, result)
            finally: browser.close()
    server.shutdown()
