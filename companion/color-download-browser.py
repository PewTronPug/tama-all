"""Actual browser Companion parser test with generated records, not stock proof."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
root=Path(__file__).resolve().parents[1]
def generated():
    p=bytearray(0x60);p[:6]=b'TAMAGO'
    p[6:6+len('Test'.encode('utf-16be'))]='Test'.encode('utf-16be')
    p[0x34:0x38]=b'TEST';p[0x48:0x4c]=len(p).to_bytes(4,'big')
    p[0x4e]=0x94;p[0x4f]=0x11;p[0x50]=0x22
    p[-2:]=(sum(p[:-2])&0xffff).to_bytes(2,'big')
    return bytes(p)
raw=generated()
# Generated one-component structural JPEG including spoofed EOI/magic in APP;
# it is not stock artwork or a verified optical image.
jpeg=bytes.fromhex('ffd8ffe1000affd954414d41474fffc0000b080001000101011100ffda0008010100003f0055ff00aaffd9')+raw
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root)) as server,sync_playwright() as p:
    Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
    if os.environ.get('WEBKIT_RUN'):
        browser=p.webkit.launch(executable_path=os.environ['WEBKIT_RUN']);platform='Linux WPE WebKit'
    else:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_RUN','/usr/bin/chromium'),args=['--no-sandbox']);platform='cloud Chromium'
    ctx=browser.new_context(viewport={'width':390,'height':844},has_touch=True,service_workers='block')
    ctx.add_init_script("localStorage.setItem('tama-all-tour-v1','seen')")
    page=ctx.new_page();page.goto(origin+'/')
    io='''async seed=>{const db=await new Promise((y,n)=>{const q=indexedDB.open('pocketpet-browser-v1',2);q.onsuccess=()=>y(q.result);q.onerror=n});const stores=['saves','keys','meta'];const rows=await new Promise((y,n)=>{const t=db.transaction(stores,seed?'readwrite':'readonly'),r={};for(const k of stores){const s=t.objectStore(k);if(seed)s.put({id:'download-qa',kind:k,marker:[5,9]});s.getAll().onsuccess=e=>r[k]=e.target.result;}t.oncomplete=()=>y(r);t.onabort=n});db.close();return rows}'''
    baseline=page.evaluate(io,True)
    for n,model in enumerate(['ps','id','idl','fouru','fouruplus']):
        if n:page.locator('#backHome').click()
        page.locator(f'.device[data-model={model}]').click();page.locator('#pearl-detail-primary').click()
        panel=page.locator('#companionWorkspace');panel.locator('summary').click()
        section=panel.get_by_label('Original download inspection',exact=True)
        field=section.get_by_label('Local original download file');button=section.get_by_role('button',name='Inspect original download')
        field.set_input_files({'name':'generated.bin','mimeType':'application/octet-stream','buffer':raw})
        button.tap();msg='Record checksum valid. Compatibility is unverified; nothing was sent, written or installed.'
        section.get_by_text(msg,exact=True).wait_for()
        section.get_by_text('Test',exact=True).wait_for()
        expected='category: 17' if model=='id' else 'category: 34'
        assert expected in section.inner_text()
        field.set_input_files({'name':'generated.jpg','mimeType':'image/jpeg','buffer':jpeg})
        button.tap();section.get_by_text(msg,exact=True).wait_for()
        assert 'JPEG' in section.get_by_label('Original download record').inner_text()
        bad=bytearray(raw);bad[-1]^=1
        field.set_input_files({'name':'invalid.bin','mimeType':'application/octet-stream','buffer':bytes(bad)})
        button.tap();section.get_by_text('Download rejected:',exact=False).wait_for()
        assert section.locator('h4').count()==0
        panel.get_by_role('button',name='Transfer to Game',exact=True).tap()
        panel.get_by_text('nothing was sent.',exact=False).wait_for()
        assert page.evaluate(io,False)==baseline
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    page.locator('#backHome').click();page.locator('.device[data-model=paradise]').click();page.locator('#pearl-detail-primary').click()
    assert page.locator('#companionWorkspace').get_by_label('Original download inspection',exact=True).count()==0
    assert page.evaluate(io,False)==baseline
    browser.close();print(f'PASS {platform}: five actual workspaces parsed generated record, own category interpretation, corrupt record rejected, transfer gates held, unrelated save/key/meta identical; no stock proof.')
