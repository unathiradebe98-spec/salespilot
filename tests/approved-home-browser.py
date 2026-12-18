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
customers = [{'id':'fictional-lead','business_name':'Example shopper','phone':None,'email':None}]
writes = []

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
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, HEAD, OPTIONS, PATCH')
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
        elif path.endswith('/leads'): self.reply(customers)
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
                ctx.close()
    finally:
        app.terminate();app.wait(timeout=10);mock.shutdown()
