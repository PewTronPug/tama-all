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
                  const {openGeneratedLinkRoomDiscard:open}=await import('/paradise-link-discard.mjs');
                  const binary=new Uint8Array(await(await fetch('/paradise-link-discard-generated.wasm')).arrayBuffer());
                  const receipts=[];
                  const expect=(value,wanted)=>{if(value!==wanted)throw Error(JSON.stringify({value,wanted}));};
                  for(const model of ['paradise','mylab']){
                    const p=await open({model,binary});
                    try{
                      expect(p.connect(),true);
                      expect(p.writeGuest(0)&&p.writeGuest(1),true);expect(p.discardCase(1),true);
                      expect(p.stats().txDiscarded,2);expect(p.stats().txLost,0);
                      expect(p.offer(0)&&p.offer(2)&&p.advance(0),true);expect(p.discardCase(2),true);
                      expect(p.stats().rxDiscarded,2);expect(p.stats().guestConsumed,0);
                      expect(p.writeGuest(42)&&p.offer(43)&&p.advance(0),true);expect(p.discardCase(3),true);
                      expect(p.stats().txDiscarded,3);expect(p.stats().rxDiscarded,3);
                      expect(p.writeGuest(44)&&p.advance(3000),true);expect(p.offer(0)&&p.offer(55),true);
                      expect(p.discardCase(4),true);expect(p.stats().txDiscarded,4);expect(p.stats().rxDiscarded,5);
                      expect(p.stats().rxPending+p.stats().txPending,0);expect(p.unlocks,false);
                      receipts.push({model,stats:p.stats(),stamp:p.stamp});
                    }finally{p.free();}
                  }
                  return receipts;
                }""")
                assert len(result)==2
                print(name, result)
            finally: browser.close()
    server.shutdown()
