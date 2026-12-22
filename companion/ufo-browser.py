"""Paradise Charge UFO browser flow."""
import json
import os
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

root = Path(__file__).resolve().parent.parent
with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=root)) as server:
    Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        browser = p.webkit.launch(executable_path=os.getenv('WEBKIT_RUN'))
        ctx = browser.new_context(accept_downloads=True, service_workers='block',
                                  viewport={'width': 390, 'height': 844}, has_touch=True)
        ctx.add_init_script("try{localStorage.setItem('tama-all-tour-v1','seen')}catch{}")
        page = ctx.new_page()
        page.set_default_timeout(15000)
        page.goto(f'http://127.0.0.1:{server.server_port}/', wait_until='domcontentloaded')
        page.locator('.device[data-model=paradise]').click()
        page.locator('#pearl-detail-primary').click()
        panel = page.locator('#companionWorkspace')
        panel.locator('summary').click()
        def click(name):
            panel.get_by_role('button', name=name, exact=True).click()
        def snapshot():
            click('Backup')
            with page.expect_download() as downloaded:
                click('Download Companion backup')
            return json.loads(downloaded.value.path().read_text())

        import re
        from itertools import combinations
        baseline=snapshot()
        def round_setup():
            click('Jobs / Garden Games')
            click('Charge UFO')
            values=list(map(int,panel.locator('[data-energy]').evaluate_all("(b)=>b.map(x=>x.dataset.energy)")))
            target=int(re.search(r'0/(\d+) energy',panel.get_by_text('energy · 0/3 batteries',exact=False).inner_text())[1])
            solutions=[combo for combo in combinations(range(6),3) if sum(values[i] for i in combo)==target]
            assert len(values)==6 and len(solutions)==1
            return solutions[0]
        win=round_setup()
        click('Launch UFO')
        panel.get_by_text('Choose exactly three batteries first.',exact=False).wait_for()
        for i in next(c for c in combinations(range(6),3) if c!=win):
            panel.locator(f'[data-action="battery-{i}"]').tap()
        click('Launch UFO')
        panel.get_by_text('Round over. No materials earned.',exact=False).wait_for()
        assert snapshot()==baseline

        win=round_setup()
        for i in win:
            panel.locator(f'[data-action="battery-{i}"]').tap()
        sel=panel.locator(f'[data-action="battery-{win[0]}"]')
        assert sel.get_attribute('aria-pressed')=='true'
        sel.focus()
        page.keyboard.press('Enter')
        assert sel.get_attribute('aria-pressed')=='false'
        sel.tap()
        click('Launch UFO')
        page.keyboard.press('Enter')
        page.keyboard.press('Enter')
        panel.get_by_text('Earned 7 local materials.').wait_for()
        earned=snapshot()
        assert earned['data']['coins']==7 and len(earned['data']['log'])==1
        assert earned['data']['log'][0]['acceptedByGuest'] is False
        page.reload(wait_until='domcontentloaded')
        page.locator('.device[data-model=paradise]').click()
        page.locator('#pearl-detail-primary').click()
        panel.locator('summary').click()
        assert snapshot()==earned
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        browser.close()
print('390px Linux WPE WebKit: UFO wrong launch preserved exact backup; exact charge earned one +7 reward with touch and keyboard, surviving reload.')
