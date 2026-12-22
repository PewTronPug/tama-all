"""Generated reviewed peers over the actual loopback WebSocket relay.
Hold a permission promise on the old connection, then reconnect on the same
peer objects before releasing it. Both browsers use genuine P-256 signed
frames; no public network or guest state."""
import os, subprocess, sys, uuid, asyncio, ssl, socket, tempfile, threading
from aiohttp import web, WSMsgType
from websockets.asyncio.client import connect
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
from browser_test_engine import launch_test_browser, LABEL

ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass

def freeport():
 with socket.socket() as s:s.bind(('127.0.0.1',0));return s.getsockname()[1]
with tempfile.TemporaryDirectory(prefix='tama-reconnect-') as temp:
 cert=Path(temp)/'cert.pem';key=Path(temp)/'key.pem'
 subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1','-keyout',str(key),'-out',str(cert)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,check=True)
 port=freeport();backend_port=freeport();origin=f'https://127.0.0.1:{port}';backend=f'ws://127.0.0.1:{backend_port}'
 proc=subprocess.Popen([sys.executable,'-B',str(ROOT/'labs/social-local-relay/server.py'),'--port',str(backend_port),'--secure-origin',origin],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
 try:
  assert 'reverse-proxy backend' in proc.stdout.readline()
  ssl_server=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);ssl_server.load_cert_chain(cert,key)
  ready=threading.Event();loop=asyncio.new_event_loop()
  async def proxy(req):
   if req.headers.get('Origin')!=origin:return web.Response(status=403)
   frontend=web.WebSocketResponse(max_msg_size=4096);await frontend.prepare(req)
   try:
    async with connect(backend+'/social-relay/',origin=origin,max_size=4096) as peer:
     async def upstream():
      async for msg in frontend:
       if msg.type!=WSMsgType.TEXT:break
       await peer.send(msg.data)
     async def downstream():
      async for msg in peer:await frontend.send_str(msg)
     tasks=[asyncio.create_task(upstream()),asyncio.create_task(downstream())]
     _,pending=await asyncio.wait(tasks,return_when=asyncio.FIRST_COMPLETED)
     for t in pending:t.cancel()
     await asyncio.gather(*tasks,return_exceptions=True)
   finally:await frontend.close()
   return frontend
  async def serve():
   app=web.Application();app.router.add_get('/social-relay/',proxy);app.router.add_get('/reconnect-fixture',lambda req:web.Response(text='<html></html>',content_type='text/html'));app.router.add_static('/',ROOT,show_index=False)
   runner=web.AppRunner(app,access_log=None);await runner.setup();await web.TCPSite(runner,'127.0.0.1',port,ssl_context=ssl_server).start();ready.set()
  def run():asyncio.set_event_loop(loop);loop.run_until_complete(serve());loop.run_forever()
  Thread(target=run,daemon=True).start();assert ready.wait(10)
  with sync_playwright() as p:
   browser=launch_test_browser(p)
   for direction in ['outbound','inbound']:
    ca=browser.new_context(service_workers='block',ignore_https_errors=True);cb=browser.new_context(service_workers='block',ignore_https_errors=True)
    a=ca.new_page();b=cb.new_page()
    for page in (a,b):
     page.goto(origin+'/reconnect-fixture')
     page.evaluate("""async()=>{const mod=await import('/social/peer-proof.mjs');window.local=await mod.generateLocalProof();}""")
    ida,idb=str(uuid.uuid4()),str(uuid.uuid4())
    pa=a.evaluate('local.proof');pb=b.evaluate('local.proof')
    for page,own,other,proof in [(a,ida,idb,pb),(b,idb,ida,pa)]:
     page.evaluate("""async ([own,other,proof])=>{ const {createInvitePeer}=await import('/social/peer-link.mjs');const {verifiedPublic}=await import('/social/peer-proof.mjs');window.states=[];window.invites=[];window.receipts=[];window.hold=false;window.entered=false;window.peer=createInvitePeer({ownId:own,friendId:other,pin:{local,peerProof:proof,peerPublic:await verifiedPublic(proof)},onStatus:x=>states.push(x),onInvite:x=>invites.push(x),onReceipt:x=>receipts.push(x),allow:async action=>{if(window.hold&&action==='playdate'){window.hold=false;window.entered=true;await new Promise(r=>window.release=r);}return true;}});}""",[own,other,proof])
    def connect_pair():
     room=a.evaluate("peer.relay(null,{mode:'secure',appBase:location.origin+'/'})");b.evaluate("room=>peer.relay(room,{mode:'secure',appBase:location.origin+'/'})",room)
     try:
      for page in (a,b):page.wait_for_function('states.at(-1)?.reachable && states.at(-1)?.keyVerified',timeout=16000)
     except Exception:
      print('A',a.evaluate('states'),'B',b.evaluate('states'),flush=True);raise
     return room
    first=connect_pair();a.evaluate('window.hold=true')
    if direction=='outbound':
     a.evaluate("()=>{window.oldOutcome=null;peer.invite('Land').then(()=>window.oldOutcome='sent').catch(()=>window.oldOutcome='refused');}")
    else:
     b.evaluate("peer.invite('Land')")
    a.wait_for_function('entered')
    b.evaluate("peer.close('Test peer connection lost')")
    a.wait_for_function("states.at(-1)?.reachable===false")
    second=connect_pair();assert second!=first
    assert a.evaluate('window.entered&&typeof window.release==="function"')
    assert a.evaluate('invites.length')==0
    # Fresh signed game intent must succeed before releasing stale permission.
    a.evaluate("peer.invite('Sky')")
    b.wait_for_function("invites.at(-1)?.direction==='incoming' && invites.at(-1)?.edition==='Sky'")
    b.evaluate("peer.respond('accept','Sky',invites.at(-1).request)")
    for page in (a,b):page.wait_for_function("receipts.at(-1)?.status==='accepted' && receipts.at(-1)?.edition==='Sky'")
    a.evaluate('window.release()')
    if direction=='outbound':a.wait_for_function("window.oldOutcome==='refused'")
    a.wait_for_timeout(100)
    assert a.evaluate("room=>states.at(-1).room===room",second)
    assert a.evaluate("states.at(-1).reachable && states.at(-1).keyVerified && invites.length===1 && receipts.length===1")
    assert b.evaluate("states.at(-1).reachable && receipts.length===1 && receipts.every(x=>!x.guestRun&&!x.unlocks)")
    a.evaluate('peer.close()');b.evaluate('peer.close()');ca.close();cb.close()
    print(f'{LABEL} actual signed local TLS relay: {direction} stale policy hold did not block new handshake or approved metadata, no old-frame or guest mutation')
   browser.close()
 finally:
  proc.terminate();proc.wait(timeout=5)
