"""SP-05C.3: real browser projection, directory parity and deferred-read rejection."""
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

ORG = "00000000-0000-4000-8000-000000000111"
USER = "00000000-0000-4000-8000-000000000222"
CUSTOMERS=[dict(id=f"fixture-{i:04}",business_name=f"Fictional shopper {i:04}",phone=f"000000{i:04}",email=f"fixture{i:04}@example.test") for i in range(1,1001)]
RANKS=[dict(handle=f"DemoSeller{i:04}",weekly=1001-i,xp=10*(1001-i)) for i in range(1,1001)]
events=[]
lead_reads=[]
role="owner"
deny_details=False
fixture_mode="normal"
expose_count=True
REVIEW_ID="fixture-review"
REQUEST=dict(id=REVIEW_ID,lead_id="fixture-1000",product_id="fixture-product",price=300,channel="Email",reason="Promotion",review_by="2099-01-01",readiness="Ready",state="Open",budget=None,closed_at=None)
CLOSED=dict(REQUEST,id="fixture-history",lead_id="fixture-0999",state="Reconfirm",readiness="Reconfirm")
PRODUCT=dict(id="fixture-product",name="Fictional curtain",sku="TEST-1",unit_price=300,promo_start=None,promo_end=None,promo_price=None,in_stock=True)

class Mock(BaseHTTPRequestHandler):
    def log_message(self,*_): pass
    def reply(self, data=None, total=None, status=200):
        raw=b"" if data is None else json.dumps(data,separators=(",",":")).encode()
        path=urlsplit(self.path).path
        if path.startswith("/rest/v1/") and self.command in ("GET","HEAD"):
            events.append((path.split("/")[-1],len(raw) if self.command=="GET" else 0,len(data) if isinstance(data,list) else None))
        self.send_response(status)
        self.send_header("Content-Type","application/json")
        self.send_header("Content-Length",str(len(raw)))
        if total is not None:
            self.send_header("Content-Range",f"0-{max(0,min(total, len(data) if isinstance(data,list) else 1)-1)}/{total}")
        else: self.send_header("Content-Range","0-0/0")
        self.send_header("Access-Control-Allow-Origin","*")
        if expose_count or self.command!="HEAD" or not path.endswith("/leads"):
            self.send_header("Access-Control-Expose-Headers","Content-Range")
        self.send_header("Access-Control-Allow-Methods","GET,HEAD,POST,OPTIONS,PATCH")
        self.send_header("Access-Control-Allow-Headers",self.headers.get("Access-Control-Request-Headers","*"))
        self.end_headers()
        if raw and self.command!="HEAD": self.wfile.write(raw)
    def do_OPTIONS(self): self.reply()
    def do_HEAD(self):
        path=urlsplit(self.path).path
        if path.endswith("/leads"):
            q=parse_qs(urlsplit(self.path).query)
            assert q.get("organization_id")==["eq."+ORG],q
            self.reply(total=len(CUSTOMERS))
        else: self.reply(total=0)
    def do_GET(self):
        path=urlsplit(self.path).path
        q=parse_qs(urlsplit(self.path).query)
        if path=="/auth/v1/user":
            self.reply(dict(id=USER,email="fixture@example.test",aud="authenticated",role="authenticated",app_metadata={},user_metadata={}))
        elif path.endswith("/memberships"):
            row=dict(organization_id=ORG,role=role,organizations=dict(name="Fictional workspace"))
            self.reply(row if "object" in self.headers.get("accept","") else [row])
        elif path.endswith("/leads"):
            assert q.get("organization_id")==["eq."+ORG],q
            columns=q["select"][0].split(",")
            rows=CUSTOMERS
            if "id" in q:
                selector=q["id"][0]
                if selector.startswith("in.("):
                    ids=selector[4:-1].split(",")
                    rows=[r for r in rows if r["id"] in ids]
                else: rows=[r for r in rows if "eq."+r["id"]==selector]
            rows=rows[:int(q.get("limit",["1000"])[0])]
            projected=[{k:r[k] for k in columns} for r in rows]
            lead_reads.append((tuple(columns),len(projected),q.get("id")))
            if deny_details and "email" in columns:
                self.reply({"message":"Fictional directory failure","code":"PGRST001"},status=500)
            else:
                self.reply(projected[0] if "object" in self.headers.get("accept","") and projected else projected,total=len(CUSTOMERS))
        elif path.endswith("/pilot_queue"):
            if q.get("id")==["eq."+REVIEW_ID]:
                self.reply({k:REQUEST[k] for k in q["select"][0].split(",")})
            else:
                self.reply([CLOSED] if q.get("state")==["neq.Open"] else ([] if fixture_mode=="empty" else [REQUEST]))
        elif path.endswith("/products"):
            self.reply([PRODUCT])
        elif path.endswith("/follow_ups"):
            task=dict(id="fixture-task",title="Fictional follow-up",due_at="2099-01-01T12:00:00+02:00",lead_id="fixture-1000")
            self.reply([] if fixture_mode=="empty" else ([dict(task,id=f"task-{i}",lead_id=f"fixture-{i:04}") for i in range(1,102)] if fixture_mode=="many" else [task]))
        elif path.endswith("/pilot_board"):
            assert q.get("select")==["handle,weekly,xp"],q
            assert q.get("order")==["weekly.desc,xp.desc,handle.asc"],q
            self.reply(RANKS[:int(q.get("limit",["1000"])[0])],total=len(RANKS))
        elif path.endswith("/pilot_goals"): self.reply({"target":20})
        elif path.endswith("/pilot_identity"): self.reply({"alias":"FixtureUser","listed":False})
        else: self.reply([])
    def do_POST(self):
        raise AssertionError("Read-only scenario must never make writes")

def b64(data): return base64.urlsafe_b64encode(json.dumps(data).encode()).decode().rstrip("=")
with socket.socket() as sock:
    sock.bind(("127.0.0.1",0)); port=sock.getsockname()[1]
mock=ThreadingHTTPServer(("127.0.0.1",39037),Mock)
threading.Thread(target=mock.serve_forever,daemon=True).start()
base=f"http://127.0.0.1:{port}"
exp=int(time.time()+1800)
jwt=b64({"alg":"HS256","typ":"JWT"})+"."+b64({"exp":exp,"sub":USER})+".c2ln"
session="base64-"+b64({"access_token":jwt,"refresh_token":"fixture-token","expires_at":exp,"expires_in":1800,"token_type":"bearer"})
baseline=os.environ.get("SP05C3_BASELINE")=="1"
with open("/tmp/salespilot-sp05c3.log","w") as log:
    app=subprocess.Popen(["node","node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",str(port)],cwd=Path(__file__).resolve().parents[1],env=dict(os.environ,NEXT_PUBLIC_SUPABASE_URL="http://127.0.0.1:39037",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="not-a-real-key"),stdout=log,stderr=log)
    try:
        for _ in range(80):
            try:
                urlopen(base+"/preview/index.html",timeout=1).close();break
            except OSError:time.sleep(.25)
        else:raise RuntimeError("App did not start")
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM","/usr/bin/chromium"),args=["--no-sandbox","--disable-dev-shm-usage"])
            for width in (320,1440):
                events.clear(); lead_reads.clear()
                ctx=browser.new_context(viewport={"width":width,"height":900},reduced_motion="reduce")
                ctx.add_cookies([{"name":"sb-127-auth-token","value":session,"url":base}])
                page=ctx.new_page()
                page.goto(base+"/dashboard/pilot")
                expect(page.get_by_role("heading",name="Your Daily Progress")).to_be_visible()
                quote=page.get_by_role("complementary",name="Quote of the day")
                expect(quote).to_have_count(1,timeout=6000)
                quote.get_by_role("button",name="Dismiss quote").click()
                cold=list(events)
                print(f"{width}px {'baseline' if baseline else 'candidate'}: initial REST body bytes {sum(e[1] for e in cold)}, reads {len(cold)}, customer bytes {sum(e[1] for e in cold if e[0]=='leads')}, customer projections {lead_reads}.",flush=True)
                assert len(lead_reads)==1
                assert lead_reads[0][0]==(("id","business_name","phone","email") if baseline else ("id","business_name")),lead_reads
                if not baseline: assert lead_reads[0][1]==1 and lead_reads[0][2]==["in.(fixture-1000)"],lead_reads
                nav=page.get_by_role("navigation",name="Mobile navigation" if width<=900 else "Desktop navigation")
                page.get_by_role("button",name="Follow-ups Today").click()
                expect(page.get_by_text("Fictional shopper 1000",exact=False)).to_be_visible()
                page.get_by_role("button",name="Open promotion alerts").click()
                expect(page.get_by_text("Fictional shopper 1000",exact=True)).to_be_visible()
                original_phone=CUSTOMERS[-1]["phone"]
                original_email=CUSTOMERS[-1]["email"]
                CUSTOMERS[-1]["email"]="fresh-fixture@example.test"
                page.get_by_role("button",name="Review email").click()
                if baseline:
                    expect(page.get_by_text("Email · "+original_email,exact=True)).to_be_visible()
                else:
                    expect(page.get_by_text("Email · fresh-fixture@example.test",exact=True)).to_be_visible()
                    assert lead_reads[-1][2]==["eq.fixture-1000"],lead_reads
                    assert lead_reads[-1][1]==1,lead_reads
                    assert lead_reads[-1][0]==("id","email"),lead_reads
                nav.get_by_role("button",name="Customers").click()
                expect(page.get_by_text("Fictional shopper 0001",exact=True)).to_be_visible()
                expect(page.get_by_role("button",name="Request",exact=True)).to_have_count(40)
                print(f"{width}px: after review and first customer-list visit, cumulative REST body bytes {sum(e[1] for e in events)}, reads {len(events)}.",flush=True)
                if not baseline:
                    assert lead_reads[-1][0]==("id","business_name","phone","email"),lead_reads
                    assert lead_reads[-1][1]==1000,lead_reads
                search=page.get_by_role("searchbox",name="Find customer")
                search.fill(original_phone)
                expect(page.get_by_text("Fictional shopper 1000",exact=True)).to_be_visible()
                page.get_by_role("button",name="Task",exact=True).click()
                expect(page.locator("form select").first).to_have_value("fixture-1000")
                expect(page.locator("form select").first).to_contain_text("Fictional shopper 1000")
                page.get_by_role("button",name="Cancel",exact=True).click()
                if not baseline:
                    # Price changes after the list was loaded must not reveal any destination.
                    page.get_by_role("button",name="Open promotion alerts").click()
                    REQUEST["price"]=301
                    page.get_by_role("button",name="Review email").click()
                    expect(page.get_by_text("Request or price changed. Refresh before contact.")).to_be_visible()
                    expect(page.get_by_text("Email · fresh-fixture@example.test",exact=True)).to_have_count(0)
                    REQUEST["price"]=300
                nav.get_by_role("button",name="Home").click()
                page.get_by_role("button",name="Refresh",exact=True).click()
                expect(page.get_by_role("button",name="Refresh",exact=True)).to_be_enabled()
                if not baseline: assert lead_reads[-1][0]==("id","business_name")
                nav.get_by_role("button",name="Customers").click()
                page.get_by_role("button",name="New customer",exact=False).click()
                page.locator('input[name="name"]').fill("Duplicate fictional shopper")
                page.locator('input[name="email"]').fill("fresh-fixture@example.test")
                page.locator('form input[type="checkbox"]').check()
                # The explicit refresh updated even the baseline's directory.
                page.get_by_role("button",name="Save",exact=True).click()
                expect(page.get_by_text("This contact already exists. Search Customers first.")).to_be_visible()
                page.get_by_role("button",name="Cancel",exact=True).click()
                nav.get_by_role("button",name="Home").click()
                page.get_by_role("button",name="Refresh",exact=True).click()
                expect(page.get_by_role("button",name="Refresh",exact=True)).to_be_enabled()
                if not baseline:
                    role="consultant"
                    nav.get_by_role("button",name="Customers").click()
                    expect(page.get_by_text("Workspace access changed. Reload this page or sign in again.")).to_be_visible()
                    expect(page.get_by_role("searchbox",name="Find customer")).to_have_count(0)
                    role="owner"
                    page.get_by_role("button",name="Refresh",exact=True).click()
                    expect(page.get_by_role("searchbox",name="Find customer")).to_be_visible()
                    nav.get_by_role("button",name="Home").click()
                    page.get_by_role("button",name="Refresh",exact=True).click()
                    expect(page.get_by_role("button",name="Refresh",exact=True)).to_be_enabled()
                    deny_details=True
                    nav.get_by_role("button",name="Customers").click()
                    expect(page.get_by_text("Could not load workspace. Check your connection or sign in again.")).to_be_visible()
                    expect(page.get_by_role("searchbox",name="Find customer")).to_have_count(0)
                    deny_details=False
                    nav.get_by_role("button",name="Home").click()
                    page.get_by_role("button",name="Refresh",exact=True).click()
                    expect(page.get_by_role("heading",name="Your Daily Progress")).to_be_visible()
                    page.get_by_role("button",name="Open promotion alerts").click()
                    page.get_by_label("Filter wishlist").select_option("History")
                    expect(page.get_by_text("Fictional shopper 0999",exact=True)).to_be_visible()
                    expect(page.get_by_role("button",name="Review new permission")).to_be_visible()
                    page.get_by_role("button",name="Review new permission").click()
                    expect(page.locator("form select").first).to_have_value("fixture-0999")
                    page.get_by_role("button",name="Cancel",exact=True).click()
                    nav.get_by_role("button",name="Home").click()
                    fixture_mode="empty"
                    before=len(lead_reads)
                    page.get_by_role("button",name="Refresh",exact=True).click()
                    expect(page.get_by_role("button",name="Refresh",exact=True)).to_be_enabled()
                    assert len(lead_reads)==before,"Idle refresh should only count customers"
                    fixture_mode="many"
                    page.get_by_role("button",name="Refresh",exact=True).click()
                    expect(page.get_by_role("button",name="Refresh",exact=True)).to_be_enabled()
                    assert len(lead_reads)==before+1 and lead_reads[-1]==(("id","business_name"),1000,None),lead_reads
                    fixture_mode="empty"
                    expose_count=False
                    page.get_by_role("button",name="Refresh",exact=True).click()
                    expect(page.get_by_role("button",name="Refresh",exact=True)).to_be_enabled()
                    assert len(lead_reads)==before+2 and lead_reads[-1]==(("id","business_name"),1000,None),lead_reads
                    expose_count=True
                    fixture_mode="normal"
                CUSTOMERS[-1]["email"]=original_email
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                print(f"{width}px: directory search, last-customer preselection, duplicate prevention, request destination and refresh verified; {'baseline' if baseline else 'membership and denied details fail closed'}.",flush=True)
                ctx.close()
            browser.close()
    finally:
        app.terminate();app.wait(timeout=10);mock.shutdown()
