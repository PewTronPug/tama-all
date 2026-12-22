"""Exact pinned isolated generated native S1C33 peer packets in actual desktop browsers."""
import os,threading
from pathlib import Path
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
files=['color-ir-generated-packet.mjs','color-ir-browser-runtime.mjs','native-byte-length.mjs','color-ir-native-disposable.wasm']
routes={'/':('text/html',b'<title>Generated native Color IR packet</title>')}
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
   results=page.evaluate("""async()=>{const {proveGeneratedColorIrPacket:prove}=await import('/color-ir-generated-packet.mjs');const binary=new Uint8Array(await(await fetch('/color-ir-native-disposable.wasm')).arrayBuffer()),out=[];for(const model of ['idl','ps'])for(const fault of ['none','cancel','corrupt'])out.push(await prove({binary,model,fault}));return out;}""")
   for model,offset in [('idl',0),('ps',3)]:
    ok,cancel,corrupt=results[offset:offset+3];assert ok['model']==model and ok['bytesPerLane']==24 and ok['barriers']==54 and ok['freshExactNativeRestore']
    assert all(x['cycles']=='19906' and x['ramWitnessOffset']==8648 for x in ok['evidence']) and all(c==[1]*24 for c in ok['chunks'])
    assert ok['evidence'][0]['received']==[(0xa6-i*29)&255 for i in range(24)] and ok['evidence'][1]['received']==[(0x31+i*37)&255 for i in range(24)]
    assert cancel['quarantined'] and cancel['cycles']==['737','737'] and corrupt['nativeRamMismatch']
    assert all(not r['stockVerified'] and not r['unlocks'] for r in (ok,cancel,corrupt))
   init=page.evaluate("""async()=>{const {openGeneratedColorIrInitializedPeer:open}=await import('/color-ir-generated-packet.mjs');const binary=new Uint8Array(await(await fetch('/color-ir-native-disposable.wasm')).arrayBuffer()),rows=[];const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);for(const model of ['idl','ps']){const g=await Promise.all([0,1].map(lane=>open({binary,model,lane}))),all=[...g],before=g.map(x=>x.checkpoint()),baseline=g.map(x=>({state:x.inspect(),lcd:x.frame()})),after=[];function check(v){if(!v)throw Error('Initialized native browser mismatch');}function pulse(peers){peers.forEach(x=>x.tick(20));const f=peers.map(x=>x.take());f.forEach((bytes,i)=>{if(bytes.length)check(peers[1-i].offer(bytes));});return f;}try{g.forEach(x=>{check(x.attach());x.start();});for(let i=0;i<55;i++)pulse(g);g.forEach(x=>check(x.pc()===x.terminal&&x.cycles()===20643n&&x.detach()));after.push(...g.map(x=>x.checkpoint()));const end=g.map(x=>({state:x.inspect(),lcd:x.frame()}));g.forEach(x=>x.free());const displaced=await Promise.all(g.map((x,i)=>x.rebuild(after[i]))),rolled=await Promise.all(g.map((x,i)=>x.rebuild(before[i])));all.push(...displaced,...rolled);for(let i=0;i<2;i++){check(displaced[i].matchesCheckpoint(after[i])&&same(displaced[i].frame(),end[i].lcd)&&rolled[i].matchesCheckpoint(before[i])&&same(rolled[i].frame(),baseline[i].lcd));check(rolled[i].attach());rolled[i].start();}let pending=false;for(let i=0;i<5&&!pending;i++)pending=pulse(rolled).every(x=>x.length>0);check(pending);for(const x of rolled){check(x.detach()&&x.state()==='discard-required');let refused=false;try{x.checkpoint()}catch{refused=true}check(refused);x.free();}const canceled=await Promise.all(rolled.map((x,i)=>x.rebuild(before[i])));all.push(...canceled);for(let i=0;i<2;i++)check(canceled[i].matchesCheckpoint(before[i])&&displaced[i].matchesCheckpoint(after[i]));rows.push({model,baselineCycles:baseline[0].state.cycles,terminalCycles:end[0].state.cycles,exactRollback:true,quarantined:true});}finally{before.forEach((t,i)=>g[i].releaseCheckpoint(t));after.forEach((t,i)=>g[i].releaseCheckpoint(t));all.forEach(x=>x.free());}}return rows;}""")
   assert init==[dict(model=m,baselineCycles='368',terminalCycles='20643',exactRollback=True,quarantined=True) for m in ('idl','ps')],init
   print(engine+' native button-gated initialized Color exact CCP1 baseline/terminal, displaced recovery, canceled native quarantine and fresh exact rollback (2/2).',flush=True)
   print(engine+' actual iD L/P’s generated native S1C33 CPU original IR, 24 bytes each lane, 54 barriers / 19906 cycles, exact fresh checkpoints, canceled quarantine and corrupt native SRAM mismatch (6/6 generated cases).',flush=True)
  finally:b.close()
 server.shutdown()
