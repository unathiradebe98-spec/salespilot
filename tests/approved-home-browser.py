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
from urllib.parse import urlsplit, parse_qs
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect

ORG = '00000000-0000-4000-8000-000000000111'
USER = '00000000-0000-4000-8000-000000000222'

role = 'owner'
customers = [{'id':'fictional-lead','business_name':'Example shopper','phone':None,'email':None}]
writes = []

def b64(data):
    return base64.urlsafe_b64encode(json.dumps(data).encode()).decode().rstrip('=')

class Mock(BaseHTTPRequestHandler):
    def log_message(self, *_): pass
    def reply(self, data=None, status=200, total=0):
        out = b'' if data is None else json.dumps(data).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(out)))
        self.send_header('Content-Range', f'0-0/{total}')
        self.send_header('Access-Control-Expose-Headers', 'Content-Range')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, HEAD, OPTIONS, PATCH')
        self.send_header('Access-Control-Allow-Headers', self.headers.get('Access-Control-Request-Headers', '*'))
        self.end_headers()
        if out and self.command != 'HEAD': self.wfile.write(out)
    def do_OPTIONS(self): self.reply()
    def do_HEAD(self): self.reply(total=len(customers) if urlsplit(self.path).path.endswith("/leads") else 0)
    def do_GET(self):
        path = urlsplit(self.path).path
        if path == '/auth/v1/user':
            self.reply({'id': USER, 'email':'fixture@example.test', 'aud':'authenticated', 'role':'authenticated', 'app_metadata':{}, 'user_metadata':{}})
        elif path.endswith('/memberships'):
            row = {'organization_id':ORG,'role':role,'organizations':{'name':'Fictional shop'}}
            self.reply(row if 'object' in self.headers.get('accept','') else [row])
        elif path.endswith('/leads'):
            q=parse_qs(urlsplit(self.path).query)
            fields=q['select'][0].split(',')
            self.reply([{k:r.get(k) for k in fields} for r in customers],total=len(customers))
        elif path.endswith('/products'): self.reply([])
        elif path.endswith('/follow_ups'): self.reply([])
        else: self.reply([])

    def do_POST(self):
        assert urlsplit(self.path).path.endswith('/leads')
        row=json.loads(self.rfile.read(int(self.headers['content-length'])))
        row['id']='fictional-created'
        assert row['organization_id']==ORG and row['created_by']==USER
        writes.append(row); customers.append(row); self.reply(row,201)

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
with open('/tmp/salespilot-approved-home.log','w') as log:
    app = subprocess.Popen(['node','node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',str(port)],cwd=Path(__file__).resolve().parents[1],env=dict(os.environ,
        NEXT_PUBLIC_SUPABASE_URL=f'http://127.0.0.1:{mock.server_port}',
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY='not-a-real-key',
        SALESPILOT_APPROVED_LAYOUT_DRAFT='1'),stdout=log,stderr=log)
    try:
        wait(port)
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'), args=['--no-sandbox','--no-zygote','--disable-dev-shm-usage'])
            for width in (320,390,1440):
                ctx=browser.new_context(viewport={'width':width,'height':900},reduced_motion='reduce')
                ctx.add_cookies([{'name':'sb-127-auth-token','value':session,'url':base}])
                page=ctx.new_page()
                page.goto(base+'/dashboard/pilot?layout=classic')
                expect(page.locator('.spApproved')).to_have_count(0)
                expect(page.get_by_role('heading',name='Today',exact=True)).to_be_visible()
                page.goto(base+'/dashboard/pilot')
                expect(page.get_by_role('heading',name='Your Daily Progress')).to_have_text('Your Daily Progress')
                expect(page.get_by_role('button',name='Edit daily visit goal')).to_contain_text('0 / 20')
                expect(page.get_by_text('No follow-ups due today.')).to_have_count(1)
                expect(page.get_by_text('No opted-in sellers on the leaderboard yet.')).to_have_count(1)
                expect(page.get_by_text('Sarah Mokoena',exact=False)).to_have_count(0)
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                assert page.locator('.approved-sidebar').evaluate('(e) => getComputedStyle(e).display !== "none"')==(width>900)
                assert page.locator('nav.nav').evaluate('(e) => getComputedStyle(e).display !== "none"')==(width<=900)
                quote=page.get_by_role('complementary',name='Quote of the day')
                expect(quote).to_have_count(1,timeout=6000)
                quote.get_by_role('button',name='Dismiss quote').click()
                page.get_by_role('button',name='Add Customer Record a new customer').click()
                expect(page.get_by_role('heading',name='New customer',exact=True)).to_have_count(1)
                page.get_by_role('button',name='Cancel',exact=True).click()
                page.get_by_role('button',name='Total Customers',exact=False).click()
                expect(page.get_by_text('Example shopper',exact=False)).to_have_count(1)
                if width<=900:
                    page.get_by_label('Quick actions',exact=True).click()
                    page.get_by_role('button',name='Create a follow-up',exact=True).click()
                    expect(page.get_by_role('heading',name='Task',exact=True)).to_have_count(1)
                # Every core workspace view remains available in the original shell.
                page.reload()
                expect(page.get_by_role('heading',name='Your Daily Progress')).to_be_visible()
                nav=page.get_by_role('navigation',name='Mobile navigation' if width<=900 else 'Desktop navigation')
                nav.get_by_role('button',name='Performance').click()
                expect(page.get_by_role('heading',name='Performance',exact=True)).to_be_visible()
                nav.get_by_role('button',name='Profile').click()
                expect(page.get_by_role('heading',name='Profile',exact=True)).to_be_visible()
                expect(page.get_by_role('button',name='Leaderboard settings')).to_be_visible()
                page.get_by_role('button',name='Open promotion alerts').click()
                expect(page.get_by_role('heading',name='Wishlist',exact=True)).to_be_visible()
                page.get_by_label('Filter wishlist').select_option('History')
                expect(page.get_by_text('No closed permissions.')).to_be_visible()
                nav.get_by_role('button',name='Home').click()
                page.get_by_role('button',name='Products Catalogue & price alerts').click()
                expect(page.get_by_role('heading',name='Products',exact=True)).to_be_visible()
                nav.get_by_role('button',name='Home').click()
                page.get_by_role('button',name='Add Customer Record a new customer').click()
                page.locator('input[name="name"]').fill('Fixture created')
                page.locator('input[name="email"]').fill('new@example.test')
                page.locator('form input[type="checkbox"]').check()
                page.get_by_role('button',name='Save',exact=True).click()
                expect(page.get_by_text('Fixture created saved')).to_be_visible()
                page.get_by_role('button',name='Set follow-up').click()
                expect(page.locator('form select').first).to_have_value('fictional-created')
                page.reload()
                expect(page.get_by_role('heading',name='Your Daily Progress')).to_be_visible()
                nav.get_by_role('button',name='Customers').click()
                expect(page.get_by_text('Fixture created',exact=True)).to_have_count(1)
                assert len(writes)==1
                customers.pop(); writes.clear()
                print(f'{width}px: approved shell, all core routes, consent history, fixture customer save/reload and preselected follow-up.')
                # SP-05: new device-only preference must not alter private access.
                nav.get_by_role('button',name='Profile').click()
                setting=page.get_by_role('checkbox',name='Use smaller Academy preview images')
                expect(setting).to_be_visible()
                setting.uncheck()
                media=[]
                page.on('response',lambda r: media.append(r.url) if '/preview/room' in r.url else None)
                page.goto(base+'/preview/index.html#home')
                page.get_by_role('button',name='Explore sample dashboard').click()
                page.goto(base+'/preview/index.html#academy')
                expect(page.locator('.video').first).to_be_visible()
                page.wait_for_function("performance.getEntriesByType('resource').some(x=>x.name.endsWith('room-20261218.webp'))")
                assert not any(x.endswith('/room.png') for x in media), media
                assert 'room-20261218.webp' in page.locator('.video').first.evaluate('(el)=>getComputedStyle(el).backgroundImage')
                data=page.evaluate("performance.getEntriesByType('resource').find(x=>x.name.endsWith('room-20261218.webp')).encodedBodySize")
                assert 0 < data <= 260000,data
                # Returning to the working app and changing the local preference.
                signed=page.goto(base+'/dashboard/pilot')
                assert 'no-store' in signed.headers.get('cache-control',''), signed.headers
                expect(page.get_by_role('heading',name='Your Daily Progress')).to_be_visible()
                nav=page.get_by_role('navigation',name='Mobile navigation' if width<=900 else 'Desktop navigation')
                nav.get_by_role('button',name='Profile').click()
                page.get_by_role('checkbox',name='Use smaller Academy preview images').check()
                page.get_by_role('link',name='Pilot guide, privacy and terms').click()
                expect(page.get_by_role('heading',name='Pilot terms and privacy')).to_be_visible()
                expect(page.get_by_text('Private testing only',exact=False)).to_be_visible()
                expect(page.get_by_role('heading',name='Your first 10 minutes')).to_be_visible()
                expect(page.get_by_text('test-shopper@example.test',exact=False)).to_be_visible()
                expect(page.get_by_role('link',name='explore the mobile sample')).to_have_attribute('href','/preview/index.html#home')
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                public=browser.new_context(viewport={'width':width,'height':900})
                login=public.new_page()
                login.goto(base+'/')
                login.get_by_role('link',name='Pilot guide, terms and privacy').click()
                expect(login.get_by_role('heading',name='Your first 10 minutes')).to_be_visible()
                public.close()
                page.goto(base+'/preview/index.html#home')
                page.get_by_role('button',name='Explore sample dashboard').click()
                page.goto(base+'/preview/index.html#academy')
                page.wait_for_function("performance.getEntriesByType('resource').some(x=>x.name.endsWith('room-lite-20261218.webp'))")
                lite=page.evaluate("performance.getEntriesByType('resource').find(x=>x.name.endsWith('room-lite-20261218.webp')).encodedBodySize")
                assert 0 < lite <= 50000,lite
                assert ctx.request.get(base+'/preview/room-lite-20261218.webp').headers['cache-control']=='public, max-age=31536000, immutable'
                assert not any(x.endswith('/room.png') for x in media), media
                # Same URL loaded again without validation/transfer while fresh.
                warm_page=ctx.new_page()
                warm_page.goto(base+'/preview/index.html#home')
                warm_page.get_by_role('button',name='Explore sample dashboard').click()
                warm_page.goto(base+'/preview/index.html#academy')
                warm_page.wait_for_function("performance.getEntriesByType('resource').some(x=>x.name.endsWith('room-lite-20261218.webp'))")
                warm=warm_page.evaluate("performance.getEntriesByType('resource').find(x=>x.name.endsWith('room-lite-20261218.webp')).transferSize")
                assert warm==0,warm
                print(f'{width}px: normal Academy image {data} B, Data Saver {lite} B, warm transfer {warm} B; private no-store and pilot notice verified.')
                ctx.close()
    finally:
        app.terminate();app.wait(timeout=10);mock.shutdown()
