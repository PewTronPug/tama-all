"""Cold-process Companion undo on both app entry points; only disposable Companion state."""
import os
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
root=Path(__file__).resolve().parents[1]
with TemporaryDirectory() as profile, ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root)) as h, sync_playwright() as p:
    Thread(target=h.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{h.server_port}/'
    def launch():
        c=p.webkit.launch_persistent_context(profile,executable_path=os.environ['WEBKIT_RUN'],viewport={'width':390,'height':844},has_touch=True,service_workers='block',accept_downloads=True)
        c.add_init_script("localStorage.setItem('tama-all-tour-v1','seen')")
        c.set_default_timeout(20000)
        return c
    def mount(c,model, page=None):
        page=page or c.new_page()
        page.goto(base if model not in ('pix','pixparty') else base+f'tests/pix/?model={model}',wait_until='domcontentloaded')
        if model not in ('pix','pixparty'):
            page.wait_for_function("""id => [...document.querySelectorAll('.device')].some(d=>d.dataset.model===id && /NO ROM|CHECKPOINT|ROM/i.test(d.querySelector('.collection-status')?.textContent||''))""",arg=model)
            page.locator(f'.device[data-model={model}]').click()
            page.locator('#pearl-detail-primary').click()
        panel=page.locator('#companionWorkspace')
        panel.locator('summary').click()
        panel.locator('.companion-body h3').first.wait_for()
        print('Opened',model,flush=True)
        return page,panel
    def undo(d):
        return d.get_by_role('button',name='Undo last Companion change',exact=True)
    first=launch()
    page,lab=mount(first,'paradise')
    other,stale=mount(first,'paradise')
    lab.get_by_label('Design name').fill('Undo fixture craft')
    lab.get_by_role('button',name='Save local design').click()
    lab.get_by_role('status').filter(has_text='Design saved in Companion only.').wait_for()
    lab.get_by_text('Changed: saved entries, activity log.',exact=False).wait_for()
    assert undo(lab).is_visible() and lab.get_by_role('button',name='Transfer to Game').get_attribute('data-receipt-only')=='true'
    stale.get_by_label('Design name').fill('Stale draft')
    stale.get_by_role('button',name='Save local design').click()
    stale.get_by_text('Companion changed in another tab.',exact=False).wait_for()
    stale.locator('summary').click();stale.locator('summary').click()
    stale.get_by_text('Undo fixture craft',exact=True).wait_for()
    assert stale.get_by_text('Stale draft',exact=True).count()==0
    other.close()
    page,pix=mount(first,'pixparty')
    pix.get_by_role('button',name='Generate local QR').click()
    code=pix.get_by_label('Local QR payload').input_value()
    pix.get_by_label('Paste Companion code').fill(code)
    pix.get_by_role('button',name='Open and save local preview').click()
    undo(pix).wait_for()
    assert pix.get_by_role('button',name='Transfer to Game').get_attribute('data-receipt-only')=='true'
    print('Both local changes saved; restarting browser',flush=True)
    page,designer=mount(first,'ps',page)
    designer.get_by_label('Pocket Designer name').fill('Peach bowl')
    designer.get_by_label('First topping').select_option('berry')
    designer.get_by_role('button',name='Save local design',exact=True).click()
    designer.get_by_text('Design saved in Pocket Designer only.',exact=True).wait_for()
    first.close()
    second=launch()
    page,lab=mount(second,'paradise')
    lab.get_by_text('Undo fixture craft',exact=True).wait_for()
    undo(lab).click()
    lab.get_by_text('Companion restored to its previous state. Pet save unchanged.',exact=True).wait_for()
    assert lab.get_by_text('Undo fixture craft',exact=True).count()==0 and undo(lab).is_hidden()
    lab.get_by_role('button',name='Transfer Log').click()
    lab.get_by_text('No Companion actions recorded.',exact=True).wait_for()
    page,pix=mount(second,'pixparty',page)
    pix.get_by_role('button',name='Local Code Library').click()
    pix.get_by_label('Saved preview',exact=False).wait_for()
    undo(pix).click()
    pix.get_by_text('No preview codes saved on this model yet.',exact=True).wait_for()
    assert undo(pix).is_hidden()
    page,designer=mount(second,'ps',page)
    shelf=designer.get_by_label('Saved Pocket Designer design')
    shelf.select_option('0')
    assert designer.get_by_label('Pocket Designer name').input_value()=='Peach bowl'
    assert designer.get_by_label('First topping').input_value()=='berry'
    designer.get_by_label('Pocket Designer name').fill('Berry breakfast')
    designer.get_by_role('button',name='Update selected design',exact=True).click()
    designer.get_by_text('Saved changes to this local design.',exact=True).wait_for()
    assert shelf.locator('option').count()==2
    assert shelf.locator('option[value="0"]').text_content()=='Berry breakfast · meal'
    undo(designer).click()
    designer.get_by_text('Companion restored to its previous state. Pet save unchanged.',exact=True).wait_for()
    assert shelf.locator('option[value="0"]').text_content()=='Peach bowl · meal'
    assert designer.get_by_role('button',name='Transfer to Game').get_attribute('data-receipt-only')=='true'
    page,classic=mount(second,'p1',page)
    assert classic.get_by_role('button',name='Transfer to Game').count()==0
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
    second.close()
    print('PASS: 390px Linux WebKit, rejecting stale tab; Paradise craft and Pix Party code persisted across full browser shutdown, then undo restored local records and log. P’s reopened saved colors/toppings and edited one entry, then Undo restored its prior name. Real game transfers locked. No ROM or guest state.',flush=True)
