"""Upgrade an existing browser cache, then return from native My Lab with the origin offline."""
from pathlib import Path
from threading import Thread
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit
import os,json,hashlib,re
here=Path(os.environ["QA_FIXTURE_ROOT"])
class Host(SimpleHTTPRequestHandler):
    generation='old'
    offline=False
    missed=set()
    refused=0
    def translate_path(self,path):
        resolved=urlsplit(path).path
        if not resolved.startswith('/tama-all/'):
            return str(here/'not-found')
        base=here/Host.generation
        candidate=(base/resolved.removeprefix('/tama-all/')).resolve()
        return str(candidate if candidate.is_relative_to(base) else here/'not-found')
    def log_message(self,fmt,*args):
        if len(args)>1 and str(args[1])=='404':
            Host.missed.add(args[0])
    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        super().end_headers()
    def do_GET(self):
        if Host.offline:
            Host.refused+=1
            self.close_connection=True
            return
        super().do_GET()
version_js="""async([scope,version])=>{
 const r=await navigator.serviceWorker.getRegistration(scope);
 if(r?.scope!==scope||r.active?.state!=='activated'||navigator.serviceWorker.controller!==r.active||r.installing)return false;
 if(!version)return true;
 const ch=new MessageChannel();
 return await new Promise(resolve=>{
  const id=setTimeout(()=>resolve(false),700);
  ch.port1.onmessage=e=>{clearTimeout(id);resolve(e.data===version);};
  navigator.serviceWorker.controller.postMessage('offline-verify-version',[ch.port2]);
 });
}"""
def wait(p,scope,version=None):
    p.wait_for_function(version_js,arg=[scope,version],timeout=36000)
def upgrade(p,scope):
    # Trigger normal ServiceWorkerRegistration.update(); do not add or replace cache entries.
    p.evaluate("async scope=>{const r=await navigator.serviceWorker.getRegistration(scope);if(r.scope!==scope)throw Error(r.scope);await r.update();}",scope)
def snapshot(p):
    q=p.locator('#companionWorkspace')
    q.get_by_role('button',name='Backup',exact=True).click()
    with p.expect_download() as out:
        q.get_by_role('button',name='Download Companion backup',exact=True).click()
    return json.loads(out.value.path().read_text())['data']
def workspace(p,root_model=None):
    if root_model:
        p.locator(f'.device[data-model={root_model}]').click()
        p.locator('#pearl-detail-primary').click()
    q=p.locator('#companionWorkspace')
    q.locator('summary').click()
    return q
def sha(p,path):
    return p.evaluate("""async url=>{const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw Error(String(r.status));return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await r.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');}""",path)
def expected(edition,path):
    return hashlib.sha256((here/edition/path).read_bytes()).hexdigest()
def version(edition,path):
    body=(here/edition/path).read_text()
    return re.search(r"const CACHE = '([^']+)'",body)[1]
def app_alias(path):
    body=(here/'repo'/path).read_text()
    return re.search(r'src="(?:\./)?(app\.js\?v=[^"]+-companion-u[0-9]+)"',body)[1]
old_root=version('old','sw.js')
new_root=version('repo','sw.js')
old_pix=version('old','tests/pix/sw.js')
new_pix=version('repo','tests/pix/sw.js')
assert old_root!=new_root and old_pix!=new_pix, 'test requires a real cache upgrade'
with TemporaryDirectory() as profile, ThreadingHTTPServer(('127.0.0.1',0),Host) as srv, sync_playwright() as pw:
    Thread(target=srv.serve_forever,daemon=True).start()
    home=f'http://127.0.0.1:{srv.server_port}/tama-all/'
    pix=home+'tests/pix/'
    def browser():
        engine=getattr(pw,os.getenv('PW_ENGINE','webkit'))
        c=engine.launch_persistent_context(profile,executable_path=os.environ['WEBKIT_RUN'],viewport={'width':390,'height':844},has_touch=True,accept_downloads=True)
        c.set_default_timeout(18000)
        c.set_default_navigation_timeout(55000)
        c.add_init_script("try{localStorage.setItem('tama-all-tour-v1','seen')}catch{}")
        return c
    try:
        c=browser();root=c.pages[0];party=c.new_page()
        root.goto(home,wait_until='load');wait(root,home,old_root)
        party.goto(pix+'?model=pixparty',wait_until='load');wait(party,pix,old_pix)
        qp=workspace(party)
        qp.get_by_role('button',name='Generate local QR').click()
        qp.get_by_label('Paste Companion code').fill(qp.get_by_label('Local QR payload').input_value())
        qp.get_by_role('button',name='Open and save local preview').click()
        qp.get_by_text('saved in Companion only',exact=False).wait_for()
        prior_party=snapshot(party)
        q=workspace(root,'ps')
        q.get_by_label('Name').fill('Saved before upgrade')
        q.get_by_role('button',name='Save local design').click()
        q.get_by_text('Design saved in Pocket Designer only.').wait_for()
        before=snapshot(root)
        root.evaluate("""async () => {
          const open=indexedDB.open('pocketpet-browser-v1',2);
          const db=await new Promise((res,rej)=>{open.onsuccess=()=>res(open.result);open.onerror=rej});
          const tx=db.transaction('roms','readwrite'), store=tx.objectStore('roms');
          for(const name of ['Fixture Alpha','Fixture Beta'])store.put({id:name,model:'paradise',name,bytes:0,hash:name,added:1});
          await new Promise((res,rej)=>{tx.oncomplete=res;tx.onerror=rej}); db.close();
        }""")
        Host.generation='repo'
        upgrade(root,home);upgrade(party,pix)
        wait(root,home,new_root);wait(party,pix,new_pix)
        root.reload(wait_until='load');party.reload(wait_until='load')
        c.close(); Host.offline=True
        c=browser();root=c.pages[0];party=c.new_page();errors=[]
        root.on('pageerror',lambda x:errors.append(str(x)))
        root.goto(home,wait_until='load');wait(root,home,new_root)
        assert sha(root,home+app_alias('index.html'))==expected('repo','app.js')
        party.goto(pix+'?model=pixparty',wait_until='load');wait(party,pix,new_pix)
        print('Both upgraded workers active after a cold offline start.',flush=True)
        alias='tests/pix/'+app_alias('tests/pix/index.html')
        assert sha(party,home+alias)==expected('repo',alias.split('?')[0])
        for tab in (root,party):
            assert sha(tab,home+'companion/asset-preview.mjs')==expected('repo','companion/asset-preview.mjs')
        print('Both offline scopes serve the expected artwork module bytes; changed on upgrade:', expected('old','companion/asset-preview.mjs')!=expected('repo','companion/asset-preview.mjs'),flush=True)
        workspace(party);assert snapshot(party)==prior_party
        workspace(root,'ps')
        assert snapshot(root)==before
        root.locator('#backHome').click()
        root.locator('.device[data-model=paradise]').click()
        root.locator('#pearl-detail-primary').click()
        root.locator('#romList [data-select="Fixture Beta"]').click()
        root.get_by_text('SELECTED · Fixture Beta',exact=False).wait_for()
        q=workspace(root)
        q.get_by_role('button',name='Open My Lab emulator',exact=True).tap()
        lab=root.locator('#labWorkspace')
        lab.locator('iframe').content_frame.locator('body').wait_for()
        root.get_by_role('button',name='← Back to Paradise',exact=True).tap()
        root.locator('#workspace').wait_for()
        root.get_by_text('SELECTED · Fixture Beta',exact=False).wait_for()
        assert root.locator('#status').inner_text().strip()=='DEVICE READY'
        assert not errors,errors
        print('PASS: both service-worker scopes upgraded; prior P’s ledger and Pix Party QR survived cold offline upgrade; native My Lab returned to the same Paradise slot without boot,',Host.refused,'refused requests.',flush=True)
        c.close()
    finally:
        print('Online missing paths:',sorted(Host.missed),flush=True)
