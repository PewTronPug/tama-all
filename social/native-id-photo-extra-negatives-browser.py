"""Independent payload-only wrong-ID/magic/group tests on exact D1 generated iD CPU.
Temporary copy only; receiver program and executable are unchanged.
"""
import hashlib,os,pathlib,subprocess,sys,threading
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(sys.argv[1]).resolve()
PIN='777e57d'
def git_file(path):return subprocess.check_output(['git','-C',str(ROOT),'show',PIN+':dev-harness/'+path])
source=git_file('id-stock-native.mjs').decode();binary=git_file('id-stock-native.wasm')
assert hashlib.sha256(binary).hexdigest()=='11862b6983d69f1a661fa5af54ade51a7eed7b871c7efb7b12faee04b32345a7'
def replace_once(s,old,new):
 assert s.count(old)==1,(old,s.count(old));return s.replace(old,new)
# Add three fixed test-only payload mutations with valid checksum. The actual
# idMediaProgram() native instructions are not modified. Oracle expectation
# adds required category rejection, never a fake native output.
source=replace_once(source,"['none','wrong-category','foreign-layout','bad-length','checksum','cancel','truncated'].includes(fault)","['none','wrong-category','foreign-layout','bad-length','checksum','cancel','truncated','wrong-id','wrong-magic','wrong-group'].includes(fault)")
source=replace_once(source," if(fault==='checksum')payload[0x80]^=1;"," if(fault==='checksum')payload[0x80]^=1;\n if(['wrong-id','wrong-magic','wrong-group'].includes(fault)){payload[fault==='wrong-id'?0x34:fault==='wrong-magic'?0:0x4e]=fault==='wrong-id'?0x41:fault==='wrong-magic'?0x55:1;new DataView(payload.buffer).setUint16(payload.length-2,payload.subarray(0,payload.length-2).reduce((n,x)=>n+x,0)&65535);}")
source=replace_once(source,"['wrong-category','foreign-layout','bad-length'].includes(fault)?0xe2","['wrong-category','foreign-layout','bad-length','wrong-id','wrong-magic','wrong-group'].includes(fault)?0xe2")
routes={'/':('text/html',b'<title>Generated original iD independent negative review</title>'),'/id-stock-native.mjs':('text/javascript',source.encode()),'/native-byte-length.mjs':('text/javascript',git_file('native-byte-length.mjs')),'/candidate.wasm':('application/wasm',binary)}
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=urlsplit(self.path).path
  if path not in routes:self.send_error(404);return
  mime,data=routes[path];self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
 def log_message(self,*_):pass
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  b=getattr(p,engine).launch(**({'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}))
  try:
   page=b.new_page();page.goto('http://127.0.0.1:'+str(server.server_port))
   result=page.evaluate("""async()=>{const {proveGeneratedOriginalIdPhotoRecord:prove}=await import('/id-stock-native.mjs');const binary=new Uint8Array(await(await fetch('/candidate.wasm')).arrayBuffer()),out=[];for(const category of ['photo-dress','photo-background'])for(const fault of ['wrong-id','wrong-magic','wrong-group'])out.push(await prove({binary,category,fault}));return out;}""")
   for r in result:
    assert r['nativeResult']==0xe2 and r['actualNativeCpuChecksum']==r['receivedChecksum'] and r['stats']['consumed']==256 and not r['acceptedDiagnostic'] and r['nativeReceivedExact'] and r['rollbackExact'] and r['flashUnchanged'] and not r['unlocks'],r
   print(engine+' 6/6 independent actual original iD S1C33 generated photo record nonempty ID / bad magic / wrong group with valid checksum native route refusal, 256 actual bytes and exact rollback. No stock.',flush=True)
  finally:b.close()
 server.shutdown()
