"""Generated local TLS reverse-proxy test, no public service, stock or physical device."""
import asyncio,json,os,re,ssl,socket,subprocess,sys,tempfile,threading
from pathlib import Path
from aiohttp import web,WSMsgType
from websockets.asyncio.client import connect
from websockets.exceptions import ConnectionClosed,InvalidStatus
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1]
pinned=os.getenv('TAMA_TEST_PINNED')=='1';crossed=os.getenv('TAMA_TEST_CROSSED_INVITES')=='1'
def freeport():
 with socket.socket() as s:s.bind(('127.0.0.1',0));return s.getsockname()[1]
with tempfile.TemporaryDirectory(prefix='tama-wss-test-') as t:
 cert=Path(t)/'cert.pem';key=Path(t)/'key.pem'
 subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1','-keyout',str(key),'-out',str(cert)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,check=True)
 port=freeport();backend_port=freeport();origin=f'https://127.0.0.1:{port}';backend=f'ws://127.0.0.1:{backend_port}'
 proc=subprocess.Popen([sys.executable,'-B',str(ROOT/'labs/social-local-relay/server.py'),'--port',str(backend_port),'--secure-origin',origin],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
 try:
  assert 'reverse-proxy backend' in proc.stdout.readline()
  ssl_server=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);ssl_server.load_cert_chain(cert,key)
  ready=threading.Event();loop=asyncio.new_event_loop();hold_cross=threading.Event();cross_count=0;cross_ready=None
  async def proxy(req):
   # This is a loopback-only generated regression server, not authenticated
   # production infrastructure. The backend independently enforces Origin.
   expected=req.headers.get('Origin')
   if expected!=origin:return web.Response(status=403)
   frontend=web.WebSocketResponse(max_msg_size=4096)
   await frontend.prepare(req)
   try:
    async with connect(backend+'/social-relay/',origin=expected,max_size=4096) as peer:
     async def upstream():
      nonlocal_cross_seen=False
      global cross_count,cross_ready
      async for msg in frontend:
       if msg.type!=WSMsgType.TEXT:break
       # Test-only proxy barrier: hold each already-signed first offer
       # until both browser clients have independently sent one.
       if hold_cross.is_set() and not nonlocal_cross_seen:
        nonlocal_cross_seen=True
        if cross_ready is None:cross_ready=asyncio.Event()
        cross_count+=1
        if cross_count==2:cross_ready.set()
        await asyncio.wait_for(cross_ready.wait(),10)
       await peer.send(msg.data)
     async def downstream():
      async for msg in peer:await frontend.send_str(msg)
     tasks=[asyncio.create_task(upstream()),asyncio.create_task(downstream())]
     done,pending=await asyncio.wait(tasks,return_when=asyncio.FIRST_COMPLETED)
     for task in pending:task.cancel()
     await asyncio.gather(*tasks,return_exceptions=True)
   finally:await frontend.close()
   return frontend
  async def serve():
   app=web.Application();app.router.add_get('/social-relay/',proxy);app.router.add_get('/social/',lambda req:web.FileResponse(ROOT/'social/index.html'));app.router.add_static('/',ROOT,show_index=False)
   runner=web.AppRunner(app,access_log=None);await runner.setup();await web.TCPSite(runner,'127.0.0.1',port,ssl_context=ssl_server).start();ready.set()
  def run():asyncio.set_event_loop(loop);loop.run_until_complete(serve());loop.run_forever()
  threading.Thread(target=run,daemon=True).start();assert ready.wait(10)
  async def negative_wire():
   import json,uuid
   room=str(uuid.uuid4());join=json.dumps(dict(v=1,kind='join',room=room));ssl_client=ssl.create_default_context(cafile=str(cert));url=f'wss://127.0.0.1:{port}/social-relay/'
   try:
    async with connect(url,origin='https://wrong.invalid',ssl=ssl_client):raise AssertionError('Wrong origin accepted')
   except InvalidStatus as e:assert e.response.status_code==403
   async with connect(url,origin=origin,ssl=ssl_client) as bad:
    await bad.send('not a join');await asyncio.wait_for(bad.wait_closed(),5)
   async with connect(url,origin=origin,ssl=ssl_client) as duplicate:
    await duplicate.send('{"v":1,"v":1,"kind":"join","room":"'+room+'"}');await asyncio.wait_for(duplicate.wait_closed(),5)
   async with connect(backend+'/social/'+room,origin=origin) as bad:
    await asyncio.wait_for(bad.wait_closed(),5);assert bad.close_code==1008
   async with connect(url,origin=origin,ssl=ssl_client) as a,connect(url,origin=origin,ssl=ssl_client) as b:
    await a.send(join);await b.send(join);assert await a.recv()=='TAMA-RELAY-READY-V1';assert await b.recv()=='TAMA-RELAY-READY-V1'
    async with connect(url,origin=origin,ssl=ssl_client) as third:
     await third.send(join);await asyncio.wait_for(third.wait_closed(),5)
    await a.send('opaque test');assert await b.recv()=='opaque test'
   print('Generated WSS Origin/malformed/path/third-peer and opaque frame checks PASS.')
  asyncio.run(negative_wire())
  with sync_playwright() as p:
   browser=launch_test_browser(p,args=['--no-sandbox'])
   c1=browser.new_context(ignore_https_errors=True,service_workers='block');c2=browser.new_context(ignore_https_errors=True,service_workers='block');a=c1.new_page();b=c2.new_page();seen=[]
   for page in (a,b):page.on('websocket',lambda ws:seen.append(ws.url))
   def profile(page,name,tag):
    page.goto(origin+'/social/');page.locator('#username').fill(name);page.locator('#tag').fill(tag);page.locator('#profile button').click();expect(page.locator('#identity')).to_contain_text(name+'#'+tag);
    if pinned:
     page.locator('#createIdentityKey').click();expect(page.locator('#keyFingerprint')).to_have_text(re.compile('^[A-Za-z0-9_-]{43}$'));page.locator('#exportPinnedCard').click()
    else:page.locator('#exportCard').click()
    expect(page.locator('#cardOut')).not_to_be_empty();card=page.locator('#cardOut').input_value();assert json.loads(card)['version']==(3 if pinned else 1);return card
   ca=profile(a,'Alice','1234');cb=profile(b,'Bob','2345')
   def approve(page,card):
    page.locator('#cardIn').fill(card);page.locator('#review').click()
    if pinned:expect(page.locator('#pinReview')).to_be_visible();page.locator('#confirmPin').check()
    page.locator('#accept').click();expect(page.locator('#friends article')).to_have_count(1);page.locator('#friends input').nth(1).check()
    page.wait_for_function("async()=>Object.values((await (await import('/social/profile-store.mjs')).localSocial()).friends)[0]?.playdates===true")
    page.locator('#relayMode').select_option('secure');page.locator('#peerFriend').focus();expect(page.locator('#peerFriend option')).to_have_count(2);page.locator('#peerFriend').select_option(index=1);page.locator('#reviewPeer').check()
   approve(a,cb);approve(b,ca)
   a.locator('#makeRelay').click();expect(a.locator('#relayCode')).not_to_be_empty(timeout=10000)
   b.locator('#relayIn').fill(a.locator('#relayCode').inner_text());b.locator('#joinRelay').click()
   for page in (a,b):expect(page.locator('#peerStatus')).to_contain_text('Reachable via HTTPS relay',timeout=20000);expect(page.locator('#friends')).to_contain_text('HTTPS relay reachable')
   if pinned:
    for page in (a,b):expect(page.locator('#peerStatus')).to_contain_text('pinned key verified');expect(page.locator('#friends')).to_contain_text('pinned key possession verified')
   assert seen==[origin.replace('https:','wss:')+'/social-relay/']*2,seen
   if crossed:
    hold_cross.set()
    a.locator('#planet').select_option('Land');b.locator('#planet').select_option('Sky')
    a.locator('#sendInvite').click();b.locator('#sendInvite').click()
    winner,loser,planet=(a,b,'Land') if json.loads(ca)['id']<json.loads(cb)['id'] else (b,a,'Sky')
    expect(winner.locator('#incomingText')).to_contain_text('Outgoing '+planet,timeout=10000)
    expect(loser.locator('#incomingText')).to_contain_text('Incoming '+planet,timeout=10000)
    expect(winner.locator('#receipt')).to_contain_text('canceled');expect(loser.locator('#receipt')).to_contain_text('canceled')
    expect(winner.locator('#incomingPanel')).to_be_visible();expect(winner.locator('#cancelInvite')).to_be_enabled();expect(winner.locator('#sendInvite')).to_be_disabled();expect(loser.locator('#incomingPanel')).to_be_visible()
    for page in (a,b):expect(page.locator('#peerStatus')).to_contain_text('Reachable via HTTPS relay')
    loser.locator('#planet').select_option(planet);expect(loser.locator('#acceptInvite')).to_be_enabled(timeout=10000)
    loser.locator('#acceptInvite').click()
    for page in (a,b):expect(page.locator('#receipt')).to_contain_text('accepted');expect(page.locator('#receipt')).to_contain_text('no guest transfer')
    print('Actual two-browser crossed signed invites preserve one explicit request; canceled receipt does not hide survivor.')
   else:
    a.locator('#planet').select_option('Neon Planets');a.locator('#sendInvite').click();expect(b.locator('#incomingText')).to_contain_text('Incoming Neon Planets')
    b.locator('#planet').select_option('Land');assert not b.locator('#acceptInvite').is_enabled()
    b.locator('#planet').select_option('Neon Planets');b.locator('#acceptInvite').click();expect(a.locator('#receipt')).to_contain_text('accepted');expect(a.locator('#receipt')).to_contain_text('no guest transfer')
   a.locator('#closePeer').click();expect(b.locator('#peerStatus')).to_contain_text('disconnected')
   browser.close();print(LABEL+':'+' actual two profiles, '+('signed pinned' if pinned else 'reviewed legacy')+' same-origin WSS via disposable local TLS proxy, explicit '+('crossed invite settlement/accept' if crossed else 'Neon invite/mismatch/accept')+'/disconnect PASS. Not direct P2P, physical phone, stock or production deployment.')
 finally:
  proc.terminate();proc.wait(timeout=10)
