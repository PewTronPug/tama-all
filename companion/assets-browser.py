"""Verify actual device artwork and catalog fallback on production entry paths. No firmware."""
import os
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
root=Path(__file__).resolve().parents[1]
models=('paradise','id','idl','fouru','fouruplus','on','ps','pluscolor','p1','p2','tamago','friends','smart','pix','pixparty')
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root)) as http, sync_playwright() as p:
    Thread(target=http.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{http.server_port}/'
    browser=p.webkit.launch(executable_path=os.environ['WEBKIT_RUN'])
    for width in (320,390):
        c=browser.new_context(service_workers='block',viewport={'width':width,'height':844},has_touch=True)
        c.add_init_script("localStorage.setItem('tama-all-tour-v1','seen')")
        page=c.new_page()
        missing_requests=[];errors=[]
        page.on('request',lambda r:missing_requests.append(r.url) if '/assets/companion/' in r.url and r.url.endswith('.png') else None)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(base,wait_until='load')
        for model in models:
            if model in ('pix','pixparty'):page.goto(base+f'tests/pix/?model={model}',wait_until='domcontentloaded')
            else:
                if model!=models[0]:page.locator('#backHome').click()
                page.locator(f'.device[data-model={model}]').click()
                page.locator('#pearl-detail-primary').click()
            print('Checking',width,model,flush=True)
            panel=page.locator('#companionWorkspace');panel.locator('summary').click()
            art=panel.get_by_role('region',name='Reference imagery')
            assert art.locator('.companion-reference-head img').evaluate('(img) => img.decode().then(() => img.naturalWidth > 0)')
            assert art.locator('.companion-reference-head img').get_attribute('src').endswith('/device-icons/'+model+'.svg')
            choices=art.get_by_label('Reference' if model in ('p1','p2') else 'Item or pack to preview',exact=True)
            assert choices.locator('option').count()>0
            count=choices.locator('option').count()
            values=choices.locator('option').evaluate_all('(opts)=>opts.map(o=>o.value)')
            if model=='idl':assert 'atelier:photo-dress' not in values
            if model=='fouruplus':assert 'touch-card:retro' not in values
            if model=='pix':assert 'item:party-bunting' not in values
            paths=choices.evaluate('''el => [...el.options].map(option => {
                el.value=option.value;
                el.dispatchEvent(new Event('change'));
                const result=el.closest('section').querySelector('.companion-reference-result');
                return [result.querySelector('code')?.textContent??null,result.querySelector('.companion-reference-missing button')?.textContent??null];
            })''')
            assert paths==[[None,None] if key.startswith('hardware:') else [f"assets/companion/{model}/{key.replace(':','/')}.png",'Asset Needed'] for key in values]
            choices.select_option(values[0])
            assert art.get_by_text('Asset Needed',exact=True).is_visible()
            art.get_by_text('Asset Needed',exact=True).click()
            if model=='paradise':
                panel.get_by_label('Lab template').select_option('lantern')
                assert art.locator('code').text_content().endswith('/craft/lantern.png')
                art.get_by_text('Asset Needed',exact=True).click()
            path=art.locator('code')
            assert path.evaluate('(x)=>x.getBoundingClientRect().right <= innerWidth+1')
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
            print(f'{width}px {model}: {count} catalog paths, actual device icon loaded',flush=True)
        assert not missing_requests, missing_requests
        assert not errors, errors
        c.close()
    browser.close()
