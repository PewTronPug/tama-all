"""No-game-firmware WebKit smoke through normal entry points."""
import os
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent.parent
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root)) as http:
    Thread(target=http.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{http.server_port}/'
    with sync_playwright() as p:
        w=p.webkit.launch(headless=True,executable_path=os.environ.get("WEBKIT_RUN"))
        errors=[]
        for width in [390, 1024]:
            print('Viewport:',width,flush=True)
            c=w.new_context(service_workers='block',reduced_motion='reduce',viewport={'width':width,'height':844},has_touch=width<500)
            page=c.new_page()
            page.on("pageerror",lambda e:errors.append(str(e)))
            page.set_default_timeout(15000)
            page.add_init_script("try{localStorage.setItem('tama-all-tour-v1','seen')}catch{}")
            page.goto(base,wait_until='domcontentloaded')
            page.locator('.device[data-model=ps]').click()
            page.locator('#pearl-detail-primary').click()
            print('Workspace selected',flush=True)
            panel=page.locator('#companionWorkspace')
            panel.locator('summary').click()
            panel.get_by_role('button',name='Save local design').click()
            panel.get_by_text('Design saved in Pocket Designer only.').wait_for()
            print('Saved design',flush=True)
            panel.get_by_role('button',name='Station Packs').click()
            panel.get_by_role('button',name='Pearl Atelier').click()
            panel.get_by_role('button',name='Save local P’s pack preview').click()
            panel.get_by_text('Saved preview: Pearl Atelier').wait_for()
            panel.get_by_role('button',name='Transfer Log').click()
            panel.get_by_text('Guest receipt: no',exact=False).first.wait_for()
            assert panel.get_by_role('button',name='Transfer to Game',exact=True).count()==1
            assert panel.get_by_role('button',name='Transfer to Game',exact=True).get_attribute('data-receipt-only')=='true'
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
            page.reload(wait_until='domcontentloaded')
            page.locator('.device[data-model=ps]').click()
            page.locator('#pearl-detail-primary').click()
            print('Workspace selected',flush=True)
            panel.locator('summary').click()
            panel.get_by_role('button',name='Transfer Log').click()
            panel.get_by_text('Guest receipt: no',exact=False).first.wait_for()
            panel.get_by_role('button',name='Station Packs').click()
            panel.get_by_text('Saved preview: Pearl Atelier').wait_for()
            page.locator('#backHome').click()
            page.locator('.device[data-model=p2]').click()
            page.locator('#pearl-detail-primary').click()
            print('Workspace selected',flush=True)
            panel.locator('summary').click()
            panel.get_by_text('This model has no transfer port.',exact=True).wait_for()
            panel.get_by_text('Mimitchi',exact=False).wait_for()
            assert panel.get_by_role('link',name='Bandai growth chart').get_attribute('href').endswith('01_257/')
            assert panel.get_by_role('button',name='Transfer to Game',exact=True).count()==0
            for model in ['paradise','id','idl']:
                page.locator('#backHome').click()
                page.locator(f'.device[data-model={model}]').click()
                page.locator('#pearl-detail-primary').click()
                panel.locator('summary').click()
                panel.get_by_role('button',name='Save local design').click()
                panel.get_by_text('Design saved in Companion only.').wait_for()
                if model in ['id','idl']:
                    assert (panel.get_by_label('Atelier room',exact=True).locator('option[value="photo-dress"]').count()==1)==(model=='id')
                if model=='paradise':
                    panel.get_by_role('button',name='Jobs / Garden Games').click()
                    panel.get_by_role('button',name='Dig for Fossils').click()
                    assert panel.locator('[data-tile]').count()==12
                    tile=panel.locator('[data-tile="0"]')
                    if width<500:
                        tile.tap()
                    else:
                        tile.focus()
                        page.keyboard.press('Enter')
                    assert tile.is_disabled()
                    assert panel.get_by_text('1/7 digs',exact=False).count()==1
                    panel.get_by_role('button',name='Food Factory').click()
                    for _ in range(8):
                        quality=panel.locator('.companion-tray').get_attribute('data-burnt')
                        panel.get_by_role('button',name='Reject' if quality=='true' else 'Serve',exact=True).click()
                    panel.get_by_text('8 correct · 8/8 sorted',exact=False).wait_for()
                    claim=panel.get_by_role('button',name='Claim 5 local materials')
                    claim.focus()
                    page.keyboard.press('Enter')
                    page.keyboard.press('Enter')
                    panel.get_by_text('Earned 5 local materials.').wait_for()
                    panel.get_by_text('Local materials: 5',exact=True).wait_for()
                    panel.get_by_role('button',name='Transfer Log').click()
                    assert panel.get_by_text('mini-game · Local only · Guest receipt: no',exact=False).count()==1
                    page.reload(wait_until='domcontentloaded')
                    page.locator('.device[data-model=paradise]').click()
                    page.locator('#pearl-detail-primary').click()
                    panel.locator('summary').click()
                    panel.get_by_role('button',name='Jobs / Garden Games').click()
                    panel.get_by_text('Local materials: 5',exact=True).wait_for()
                    panel.get_by_role('button',name='Lab Log / Packs').click()
                    panel.get_by_label('Lab pack JSON').set_input_files({'name':'preview.json','mimeType':'application/json','buffer':b'{"format":"tama-all-paradise-lab-v1","title":"Autumn","items":[{"name":"Kite","category":"Outside toy"}]}'})
                    panel.get_by_role('button',name='Inspect Lab pack').click()
                    panel.get_by_role('button',name='Save local pack preview').click()
                    panel.get_by_text('Saved preview: Autumn',exact=False).wait_for()
                    panel.get_by_role('button',name='Egg Study').click()
                    panel.get_by_label('Planet',exact=True).select_option('Sky')
                    panel.get_by_label('Observation name').fill('Sky Study')
                    panel.get_by_role('button',name='Save egg observation').click()
                    panel.get_by_text('Sky Study · Sky · spots').wait_for()
                panel.get_by_role('button',name='Transfer Log').click()
                panel.get_by_text('Guest receipt: no',exact=False).first.wait_for()
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
            for model in ['p1','pluscolor','tamago','friends','fouru','fouruplus','on','smart']:
                page.locator('#backHome').click()
                page.locator(f'.device[data-model={model}]').click()
                page.locator('#pearl-detail-primary').click()
                panel.locator('summary').click()
                if model=='p1':
                    panel.get_by_role('button',name='Record observation').click()
                    panel.get_by_text('Manual observation logged.',exact=False).wait_for()
                    assert panel.get_by_role('link',name='Bandai growth chart').get_attribute('href').endswith('01_200/')
                    assert panel.get_by_role('button',name='Transfer to Game',exact=True).count()==0
                    continue
                if model=='pluscolor':
                    panel.get_by_role('button',name='Gotchi Bank').click()
                    panel.get_by_role('button',name='Earn 4 local points').click()
                    panel.get_by_text('Local balance: 4').wait_for()
                    panel.get_by_role('button',name='Catalog / Creator').click()
                    panel.get_by_role('button',name='Buy Garden Rice',exact=False).click()
                    panel.get_by_role('button',name='Collected Garden Rice').wait_for()
                elif model=='tamago':
                    panel.get_by_label('Virtual figure').select_option('mame')
                    panel.get_by_role('button',name='Change local figure').click()
                    panel.get_by_text('Active local figure: Mametchi').wait_for()
                    panel.get_by_role('button',name='Offline TamaTown').click()
                    panel.get_by_role('button',name='Collect local reward').click()
                    panel.get_by_text('Reward collected locally.').wait_for()
                elif model=='friends':
                    panel.get_by_role('button',name='Bump Preview').click()
                    panel.get_by_role('button',name='Preview Friend Bump').click()
                    panel.get_by_text('Paper Star Ring · preview only',exact=False).wait_for()
                elif model=='on':
                    assert page.locator('#meetsStudio [data-companion-station]').count()==1
                    panel.get_by_role('button',name='Preview visit').click()
                    panel.get_by_text('Petal Ribbon preview (not installed).',exact=False).wait_for()
                elif model=='smart':
                    page.on("dialog",lambda d:d.accept())
                    slot=panel.get_by_label('Virtual Smart card')
                    slot.select_option('garden')
                    panel.get_by_role('button',name='Change local card').click()
                    panel.get_by_text('Active local card: Spring Garden',exact=False).wait_for()
                    panel.get_by_label('Virtual Smart card').select_option('night')
                    panel.get_by_role('button',name='Change local card').click()
                    panel.get_by_text('Active local card: Starlight',exact=False).wait_for()
                else:
                    panel.get_by_role('button',name='Touch Spots').click()
                    panel.get_by_text('Touch count: 0',exact=False).wait_for()
                    panel.get_by_role('button',name='Tap random NFC device').click()
                    panel.get_by_text('Touch count: 1',exact=False).wait_for()
                panel.get_by_role('button',name='Transfer Log').click()
                panel.get_by_text('Guest receipt: no',exact=False).first.wait_for()
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
            for model in ['pix','pixparty']:
                print('Route:',model,flush=True)
                page.goto(base+f'tests/pix/?model={model}',wait_until='domcontentloaded')
                panel.locator('summary').click()
                panel.get_by_text('Stock Tama Code scan' if model=='pix' else 'Stock Party and Playdate scan',exact=False).wait_for()
                assert panel.get_by_role('button',name='Transfer to Game',exact=True).count()==1
                assert panel.get_by_role('button',name='Transfer to Game',exact=True).get_attribute('data-receipt-only')=='true'
                panel.get_by_role('button',name='Generate local QR').click()
                payload=panel.get_by_label('Local QR payload').input_value()
                assert payload.startswith('TAMAALL-PIX-PREVIEW:')
                panel.get_by_text('Download local QR PNG').wait_for()
                assert panel.get_by_text('Download local QR PNG').get_attribute('href').startswith('data:image/png')
                panel.get_by_label('Paste Companion code').fill(payload)
                panel.get_by_role('button',name='Open and save local preview').click()
                panel.get_by_text('saved in Companion only',exact=False).wait_for()
                assert panel.get_by_role('button',name='Scan directly in emulator').count()==0
            c.close()
        assert not errors,errors
        w.close()
print('Linux WPE WebKit 390px and 1024px: P’s design save and reload, Gen 2 archive, Paradise local craft/job/pack, iD and iD L design gates, isolated 4U/4U+ touches and Meets Station local preview, Smart slot replacement, Pix/Pix Party local QR PNG generation, Plus Color purchase, Tama-Go slot/reward, Friends Bump, and both Classic Archives, local P’s packs and Paradise egg observations, no shell errors.')
