"""Explicit browser test selection; never call Linux WebKit real iPhone Safari."""
import os
ENGINE=os.getenv('TAMA_TEST_ENGINE','chromium')
LABEL='Linux WebKit (cloud desktop)' if ENGINE=='webkit' else 'Chromium (cloud desktop)'
def launch_test_browser(p,args=None):
 if ENGINE=='webkit':return p.webkit.launch(headless=True)
 if ENGINE!='chromium':raise RuntimeError('Unsupported test engine')
 return p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN','/tmp/chromium'),args=args or ['--no-sandbox'])
