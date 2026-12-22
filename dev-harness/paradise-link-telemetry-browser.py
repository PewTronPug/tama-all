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
        for name in ('chromium','webkit'):
            options = {'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if name=='chromium' and os.environ.get('CHROMIUM_RUN') else {}
            browser=getattr(p,name).launch(**options)
            try:
                page=browser.new_page()
                page.goto(f'http://127.0.0.1:{server.server_port}/')
                result=page.evaluate("""async()=>{
                  const {openGeneratedLinkRoomTelemetry:open}=await import('/paradise-link-telemetry.mjs');
                  const binary=new Uint8Array(await(await fetch('/paradise-link-telemetry-generated.wasm')).arrayBuffer());
                  const receipts=[];
                  const expect=(value,wanted)=>{if(value!==wanted)throw Error(JSON.stringify({value,wanted}));};
                  for(const [source,target] of [['paradise','paradise'],['mylab','paradise'],['paradise','mylab']]){
                    const a=await open({binary,model:source}),b=await open({binary,model:target});
                    try{
                      expect(a.connect()&&b.connect(),true);expect(b.stats().guestConsumed,0);
                      for(const n of [0,41,255])expect(a.writeGuest(n),true);
                      expect(a.stats().txPending,3);expect(a.take(),null);
                      expect(a.advance(10000),true);const bytes=a.take();
                      expect(String(bytes),'0,41,255');expect(a.stats().txPending,0);
                      for(const n of bytes)expect(b.offer(n),true);
                      expect(b.stats().rxPending,3);expect(b.advance(0),true);
                      expect(b.stats().guestConsumed,0);expect(b.readGuest(),0);
                      expect(b.stats().guestConsumed,1);expect(b.stats().rxPending,2);
                      expect(b.readGuest(),41);expect(b.readGuest(),255);expect(b.readGuest(),null);
                      const quiet=b.stats();expect(quiet.rxPending+quiet.txPending,0);
                      expect(quiet.guestConsumed,3);expect(quiet.rxDropped+quiet.txLost,0);
                      expect(a.disconnect(),'clean');expect(b.disconnect(),'clean');
                      expect(b.connect(),true);expect(b.offer(5),true);
                      expect(b.disconnect(),'discard-required');expect(b.connect(),false);
                      expect(b.guestVerified,false);expect(b.unlocks,false);
                      receipts.push({source,target,quiet,stamp:b.stamp});
                    }finally{a.free();b.free();}
                  }
                  return receipts;
                }""")
                assert len(result)==3
                print(name, result)
            finally: browser.close()
    server.shutdown()
