"""Isolated browser smoke: local mock auth/database and fictional catalogue response."""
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
URL = 'https://curtains.example/catalogue'
PRODUCTS = [{'id':'example', 'sku':'EXISTS', 'name':'Existing item', 'unit_price':540,'in_stock':True}]
fixture = {'items': [
    {'sku':'EXISTS','name':'Existing item online','price':550,'sale':None,'stock':'in'},
    {'sku':'NEW-A','name':'Linen curtain package','price':899,'sale':{'price':749,'starts':'2026-12-18','ends':'2026-12-20'},'stock':'unknown'},
    {'sku':'NEW-B','name':'Voile package','price':450,'sale':None,'stock':'in'},
], 'skipped': 1}
writes = []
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
        elif path.endswith('/products'): self.reply(PRODUCTS)
        else: self.reply([])
    def do_POST(self):
        assert urlsplit(self.path).path.endswith('/products')
        rows = json.loads(self.rfile.read(int(self.headers['content-length'])))
        writes.extend(rows)
        for row in rows:
            PRODUCTS.append(dict(row, id=row['sku']))
        self.reply(status=201)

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
with open('/tmp/salespilot-package-browser.log','w') as log:
    app = subprocess.Popen(['node', 'node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', str(port)], cwd=Path(__file__).resolve().parents[1], env=dict(os.environ,
        NEXT_PUBLIC_SUPABASE_URL=f'http://127.0.0.1:{mock.server_port}',
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY='not-a-real-key',
        SALESPILOT_CATALOGUE_PILOT=json.dumps({ORG:URL})), stdout=log, stderr=log)
    try:
        wait(port)
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM', '/usr/bin/chromium'), args=['--no-sandbox'])
            data = {'url':URL,'organization':ORG}
            unauth = browser.new_context().request.post(base+'/api/catalog-preview', data=data, headers={'Origin':base,'Content-Type':'application/json'})
            assert unauth.status == 401, (unauth.status,unauth.text())
            for width in (320, 1440):
                PRODUCTS[:] = PRODUCTS[:1]
                writes.clear()
                ctx = browser.new_context(viewport={'width':width,'height':900})
                ctx.add_cookies([{'name':'sb-127-auth-token','value':session,'url':base}])
                page = ctx.new_page()
                assert ctx.request.post(base+'/api/catalog-preview', data=dict(data,url='https://other-shop.example/catalogue'), headers={'Origin':base,'Content-Type':'application/json'}).status == 422
                page.goto(base+'/dashboard/pilot?layout=classic')
                page.get_by_role('button', name='Products', exact=True).click()
                expect(page.get_by_role('button',name='New product',exact=False)).to_be_visible()
                page.get_by_role('button',name='Import from website').click()
                expect(page.get_by_role('textbox',name='Company catalogue link')).to_be_visible()
                page.get_by_role('textbox',name='Company catalogue link').fill(URL)
                page.route('**/api/catalog-preview',lambda route: route.fulfill(json=fixture))
                page.get_by_role('button',name='Preview packages').click()
                expect(page.get_by_text('Nothing has been saved.',exact=False)).to_be_visible()
                expect(page.get_by_role('button',name='Import selected (0)')).to_be_disabled()
                expect(page.get_by_role('checkbox',name='Existing item online',exact=False)).to_be_disabled()
                assert not writes
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                if width == 320 and os.environ.get('IMPORT_SCREENSHOT'):
                    page.screenshot(path=os.environ['IMPORT_SCREENSHOT'], full_page=True)
                page.get_by_role('checkbox',name='Linen curtain package',exact=False).check()
                page.get_by_role('button',name='Import selected (1)').click()
                expect(page.get_by_role('status').filter(has_text='1 package added.')).to_be_visible()
                assert len(writes) == 1 and writes[0]['sku']=='NEW-A'
                assert not writes[0]['in_stock'] and writes[0]['promo_price']==749
                page.reload()
                page.get_by_role('button', name='Products', exact=True).click()
                expect(page.get_by_text('Linen curtain package · NEW-A')).to_be_visible()
                expect(page.get_by_text('Voile package',exact=False)).to_have_count(0)
                ctx.close()
                print(f'{width}px: preview did not write, selected package only, promotion and stock retained, reload confirmed')
            role = 'consultant'
            ctx = browser.new_context()
            ctx.add_cookies([{'name':'sb-127-auth-token','value':session,'url':base}])
            assert ctx.request.post(base+'/api/catalog-preview', data=data, headers={'Origin':base,'Content-Type':'application/json'}).status == 403
            page = ctx.new_page()
            page.goto(base+'/dashboard/pilot?layout=classic')
            page.get_by_role('button',name='Products',exact=True).click()
            expect(page.get_by_role('button',name='Import from website')).to_have_count(0)
            print('Route gates: signed out, unapproved source and consultant refused; consultant control hidden')
    finally:
        app.terminate()
        app.wait(timeout=10)
        mock.shutdown()
