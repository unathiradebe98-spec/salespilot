"""Isolated larger-workspace browser and payload measurement, never hosted data."""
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
role="owner"
deny_board=False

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
        self.send_header("Access-Control-Expose-Headers","Content-Range")
        self.send_header("Access-Control-Allow-Methods","GET,HEAD,POST,OPTIONS,PATCH")
        self.send_header("Access-Control-Allow-Headers",self.headers.get("Access-Control-Request-Headers","*"))
        self.end_headers()
        if raw and self.command!="HEAD": self.wfile.write(raw)
    def do_OPTIONS(self): self.reply()
    def do_HEAD(self): self.reply(total=len(CUSTOMERS) if urlsplit(self.path).path.endswith("/leads") else 0)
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
            self.reply([{k:r[k] for k in columns} for r in CUSTOMERS[:int(q.get("limit",["1000"])[0])]],total=len(CUSTOMERS))
        elif path.endswith("/pilot_board"):
            assert q.get("select")==["handle,weekly,xp"],q
            assert q.get("order")==["weekly.desc,xp.desc,handle.asc"],q
            if deny_board:
                self.reply({"message":"Fictional ranking failure","code":"PGRST001"},status=500)
            else: self.reply(RANKS[:int(q.get("limit",["1000"])[0])],total=len(RANKS))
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
baseline=os.environ.get("SP05C_BASELINE")=="1"
with open("/tmp/salespilot-sp05c2.log","w") as log:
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
                events.clear()
                ctx=browser.new_context(viewport={"width":width,"height":900},reduced_motion="reduce")
                ctx.add_cookies([{"name":"sb-127-auth-token","value":session,"url":base}])
                page=ctx.new_page()
                page.goto(base+"/dashboard/pilot")
                expect(page.get_by_role("heading",name="Your Daily Progress")).to_be_visible()
                quote=page.get_by_role("complementary",name="Quote of the day")
                expect(quote).to_have_count(1,timeout=6000)
                quote.get_by_role("button",name="Dismiss quote").click()
                cold=list(events)
                board=[e for e in cold if e[0]=="pilot_board"]
                assert len(board)==1,board
                nav=page.get_by_role("navigation",name="Mobile navigation" if width<=900 else "Desktop navigation")
                nav.get_by_role("button",name="Customers").click()
                expect(page.get_by_text("Fictional shopper 0001",exact=True)).to_be_visible()
                initial_cards=page.get_by_role("button",name="Request",exact=True).count()
                print(f"{width}px {'baseline' if baseline else 'candidate'}: leaderboard GET {board[0][2]} rows / {board[0][1]} JSON bytes; all initial REST body bytes {sum(e[1] for e in cold)}; customer cards {initial_cards}; reads {len(cold)}.",flush=True)
                if baseline:
                    assert board[0][2]==1000 and initial_cards==1000
                else:
                    assert board[0][2]==8 and initial_cards==40
                    page.get_by_role("button",name="Show more customers").click()
                    assert page.get_by_role("button",name="Request",exact=True).count()==80
                search=page.get_by_role("searchbox",name="Find customer")
                search.fill("Fictional shopper 1000")
                expect(page.get_by_text("Fictional shopper 1000",exact=True)).to_be_visible()
                assert page.get_by_role("button",name="Request",exact=True).count()==1
                page.get_by_role("button",name="Task",exact=True).click()
                expect(page.locator("form select").first).to_have_value("fixture-1000")
                page.get_by_role("button",name="Cancel",exact=True).click()
                nav.get_by_role("button",name="Customers").click()
                page.get_by_role("button",name="New customer",exact=False).click()
                page.locator('input[name="name"]').fill("Duplicate fictional shopper")
                page.locator('input[name="email"]').fill("fixture1000@example.test")
                page.locator('form input[type="checkbox"]').check()
                page.get_by_role("button",name="Save",exact=True).click()
                expect(page.get_by_text("This contact already exists. Search Customers first.")).to_be_visible()
                page.get_by_role("button",name="Cancel",exact=True).click()
                nav.get_by_role("button",name="Performance").click()
                expect(page.get_by_text("DemoSeller0008",exact=False)).to_be_visible()
                before=len([e for e in events if e[0]=="pilot_board"])
                page.get_by_role("button",name="Leaderboard settings").click()
                expect(page.get_by_text("1. DemoSeller0001",exact=True)).to_be_visible()
                expect(page.get_by_text("1000. DemoSeller1000",exact=True)).to_be_visible()
                after=len([e for e in events if e[0]=="pilot_board"])
                assert after==before+(0 if baseline else 1),(before,after)
                if not baseline:
                    # Refresh while viewing details preserves full rankings.
                    with page.expect_response(lambda r: "/rest/v1/pilot_board?" in r.url and r.request.method=="GET") as full_response:
                        page.get_by_role("button",name="Refresh",exact=True).click()
                    assert len(full_response.value.json())==1000
                    expect(page.get_by_text("1000. DemoSeller1000",exact=True)).to_be_visible()
                    expect(page.get_by_role("button",name="Save",exact=True)).to_be_enabled()
                    nav.get_by_role("button",name="Home").click()
                    with page.expect_response(lambda r: "/rest/v1/pilot_board?" in r.url and r.request.method=="GET") as summary_response:
                        page.get_by_role("button",name="Refresh",exact=True).click()
                    assert len(summary_response.value.json())==8
                    expect(page.get_by_role("button",name="Refresh",exact=True)).to_be_enabled()
                    expect(page.get_by_role("heading",name="Your Daily Progress")).to_be_visible()
                    assert [e for e in events if e[0]=="pilot_board"][-1][2]==8
                    # Revoked workspace membership while opening the full board must fail closed.
                    nav.get_by_role("button",name="Profile").click()
                    role="consultant"
                    page.get_by_role("button",name="Leaderboard settings").click()
                    expect(page.get_by_text("Workspace access changed. Reload this page or sign in again.")).to_be_visible()
                    expect(page.get_by_text("1000. DemoSeller1000",exact=True)).to_have_count(0)
                    expect(page.get_by_role("button",name="Save",exact=True)).to_have_count(0)
                    role="owner"
                    page.get_by_role("button",name="Refresh",exact=True).click()
                    expect(page.get_by_role("button",name="Leaderboard settings")).to_be_visible()
                    deny_board=True
                    page.get_by_role("button",name="Leaderboard settings").click()
                    expect(page.get_by_text("Could not load workspace. Check your connection or sign in again.")).to_be_visible()
                    expect(page.get_by_role("button",name="Save",exact=True)).to_have_count(0)
                    deny_board=False
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                print(f"{width}px: last customer visible by search and preselected task; duplicate prevented; full rankings accessible; {'baseline' if baseline else 'refresh and authorization failure checks passed'}.",flush=True)
                ctx.close()
            browser.close()
    finally:
        app.terminate();app.wait(timeout=10);mock.shutdown()
