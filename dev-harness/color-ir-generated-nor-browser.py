"""Exact pinned isolated generated native S1C33 peer packets in actual desktop browsers."""
import os,threading
from pathlib import Path
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
files=['color-ir-generated-nor.mjs','color-ir-browser-runtime.mjs','native-byte-length.mjs','color-ir-native-disposable.wasm']
routes={'/':('text/html',b'<title>Generated Color IR validated NOR</title>')}
for n in files:routes['/'+n]=('application/wasm' if n.endswith('.wasm') else 'text/javascript',(root/n).read_bytes())
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=urlsplit(self.path).path
  if path not in routes:self.send_error(404);return
  typ,body=routes[path];self.send_response(200);self.send_header('Content-Type',typ);self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 def log_message(self,*_):pass
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  b=getattr(p,engine).launch(**({'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}))
  try:
   page=b.new_page();page.goto('http://127.0.0.1:'+str(server.server_port))
   results=page.evaluate("""async()=>{const {proveColorIrGeneratedNor:prove}=await import('/color-ir-generated-nor.mjs');const binary=new Uint8Array(await(await fetch('/color-ir-native-disposable.wasm')).arrayBuffer()),out=[];for(const model of ['ps','idl'])for(const fault of ['none','corrupt','truncate','cancel','review-cancel','program-cancel'])out.push(await prove({binary,model,fault}));return out;}""")
   for model,offset,slot,sha,part,cyc,busy in [('ps',0,0x5a0000,'2856bd90a6557900b056c902614e22629869869dab586e19e42ac9c816041649',1,'60515',0),('idl',6,0x590000,'fcfc2663bc5dca5881c482375f2c03b41178732d5e11adebd456e389d981dc24',3,'60555',3)]:
    ok,corrupt,truncated,cancel,review,program=results[offset:offset+6]
    assert ok['model']==model and ok['actualNativeRx']==ok['actualNativeTx']==ok['nativeProgrammed']==ok['nativeReadback']==96 and ok['actualNativeValidated'] and ok['secondExplicitConsent'] and ok['liveOverlay']==1 and ok['slotOffset']==slot and ok['overlayBaseField']==6532 and ok['cycles']=='79257' and ok['terminalPC']==4174 and ok['barriers']==154 and ok['sha256']==sha and ok['displacedExact']
    assert corrupt['nativeRejected'] and corrupt['zeroNorChanges'] and truncated['actualOffered']==90 and truncated['waitingNative'] and truncated['zeroNorChanges']
    assert cancel['actualOffered']==15 and cancel['partialCaptureRefused'] and review['explicitConsentDeclined'] and review['zeroNorChanges'] and program['nativePartialProgrammed']==part and program['partialCycles']==cyc and program['blockedBusyCaptures']==busy
    assert all(r['rollbackExact'] and not r['stockVerified'] and not r['unlocks'] for r in results[offset:offset+6])
   print(engine+' actual generated native P’s/iD L IR→full 96-byte native validation→explicit B→actual NOR program/readback; separate live overlays, 5 failure modes each, exact rollback (12/12).',flush=True)
  finally:b.close()
 server.shutdown()
