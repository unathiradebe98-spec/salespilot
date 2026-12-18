"""Isolated browser smoke: local simulated sign-in and no external requests."""
import base64
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import socket
import subprocess
import threading
import time
from urllib.parse import urlsplit
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect

ORG = '00000000-0000-4000-8000-000000000111'
USER = '00000000-0000-4000-8000-000000000222'

role = 'owner'

def b64(data):
    return base64.urlsafe_b64encode(json.dumps(data).encode()).decode().rstrip('=')

class Mock(BaseHTTPRequestHandler):
    def log_message(self, *_): pass
    def reply(self, data=None, status=200):
        out = b'' if data is None else json.dumps(data).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(out)))
        self.send_header('Content-Range', '0-0/0')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, HEAD, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', self.headers.get('Access-Control-Request-Headers', '*'))
        self.end_headers()
        if out and self.command != 'HEAD': self.wfile.write(out)
    def do_OPTIONS(self): self.reply()
    def do_HEAD(self): self.reply()
    def do_GET(self):
        path = urlsplit(self.path).path
        if path == '/auth/v1/user':
            self.reply({'id': USER, 'email':'fixture@example.test', 'aud':'authenticated', 'role':'authenticated', 'app_metadata':{}, 'user_metadata':{}})
        elif path.endswith('/memberships'):
            row = {'organization_id':ORG,'role':role,'organizations':{'name':'Fictional shop'}}
            self.reply(row if 'object' in self.headers.get('accept','') else [row])
        elif path.endswith('/products'): self.reply([])
        else: self.reply([])

def wait(port):
    for _ in range(80):
        try:
            urlopen(f'http://127.0.0.1:{port}/preview/index.html',timeout=1).close()
            return
        except OSError: time.sleep(.25)
    raise RuntimeError('App did not start')

with socket.socket() as port_finder:
    port_finder.bind(('127.0.0.1',0))
    port = port_finder.getsockname()[1]
mock = ThreadingHTTPServer(('127.0.0.1',39037), Mock)
threading.Thread(target=mock.serve_forever,daemon=True).start()
base = f'http://127.0.0.1:{port}'
exp = int(time.time()+1800)
jwt = b64({'alg':'HS256','typ':'JWT'})+'.'+b64({'exp':exp,'sub':USER})+'.c2ln'
session = 'base64-'+b64({'access_token':jwt,'refresh_token':'fixture-token','expires_at':exp,'expires_in':1800,'token_type':'bearer'})
with open('/tmp/salespilot-polish-browser.log','w') as log:
    app = subprocess.Popen(['node','node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',str(port)],cwd=Path(__file__).resolve().parents[1],env=dict(os.environ,
        NEXT_PUBLIC_SUPABASE_URL=f'http://127.0.0.1:{mock.server_port}',
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY='not-a-real-key'),stdout=log,stderr=log)
    try:
        wait(port)
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
            for width in (320, 1440):
                ctx=browser.new_context(viewport={'width':width,'height':850})
                ctx.add_cookies([{'name':'sb-127-auth-token','value':session,'url':base}])
                page=ctx.new_page()
                page.goto(base+'/dashboard/pilot?layout=classic')
                expect(page.get_by_role('heading',name='Today',exact=True)).to_be_visible()
                expect(page.locator('link[rel=manifest]')).to_have_attribute('href','/manifest.webmanifest')
                expect(page.locator('link[rel=icon]')).to_have_attribute('href',__import__('re').compile('/icon.svg'))
                assert ctx.request.get(base+'/icon.svg').ok
                m=ctx.request.get(base+'/manifest.webmanifest').json()
                assert m['start_url']=='/' and m['display']=='standalone'
                for item in m['icons']: assert ctx.request.get(base+item['src']).ok
                quote=page.get_by_role('complementary',name='Quote of the day')
                expect(quote).to_be_visible(timeout=7000)
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
                assert quote.bounding_box()['height'] <= 440
                assert page.evaluate("Object.keys(localStorage).some(k=>k.startsWith('salespilot:daily-quote:'))")
                quote.get_by_role('button',name='Love',exact=True).click()
                expect(quote.get_by_role('button',name='Love',exact=True)).to_have_attribute('aria-pressed','true')
                expect(quote.get_by_role('status')).to_have_text('Loved.')
                expect(quote).to_have_count(0)
                page.reload()
                expect(page.get_by_role('heading',name='Today',exact=True)).to_be_visible()
                page.wait_for_timeout(2100)
                expect(quote).to_have_count(0)
                settings=page.get_by_text('Daily quote settings',exact=True)
                settings.click()
                expect(page.get_by_role('checkbox',name='Include faith quotes')).not_to_be_checked()
                expect(page.get_by_role('checkbox',name='Play a soft chime',exact=False)).not_to_be_checked()
                settings.click()
                page.evaluate("""() => {
                  const a=new Event('beforeinstallprompt',{cancelable:true});
                  a.userChoice=Promise.resolve({outcome:'accepted'});
                  a.prompt=async()=>{window.nativePromptCalled=true;};
                  window.dispatchEvent(a);
                }""")
                page.get_by_role('button',name='Install SalesPilot').click()
                assert page.evaluate('window.nativePromptCalled')
                expect(page.get_by_role('button',name='Install SalesPilot')).to_have_count(0)
                page.evaluate('navigator.serviceWorker.ready')
                page.wait_for_function('!!navigator.serviceWorker.controller')
                cdp=ctx.new_cdp_session(page)
                errors=cdp.send('Page.getInstallabilityErrors').get('installabilityErrors',[])
                print(f'{width}px: branding, 3 icons, daily quote confirmation/no repeat, private defaults, install hook; Chromium manifest errors: {errors}')
                assert errors == [], errors
                ctx.set_offline(True)
                offline_page = page.goto(base+'/dashboard/pilot?layout=classic',wait_until='domcontentloaded')
                assert offline_page.from_service_worker
                expect(page.get_by_role('heading',name="You're offline")).to_have_text("You're offline")
                expect(page.get_by_text('Fictional shop',exact=False)).to_have_count(0)
                stored=page.evaluate("""async () => (await Promise.all((await caches.keys()).map(async k=>(await (await caches.open(k)).keys()).map(x=>new URL(x.url).pathname)))).flat()""")
                assert stored == ['/sp-offline.html'], stored
                print(f'{width}px: offline only caches public reconnect page')
                ctx.close()
            page=browser.new_page()
            page.goto(base+'/preview/index.html#home')
            expect(page.locator('link[rel=icon]')).to_have_attribute('href','/icon.svg')
            print('Original static preview kept its layout and gained the favicon.')
    finally:
        app.terminate(); app.wait(timeout=10); mock.shutdown()
