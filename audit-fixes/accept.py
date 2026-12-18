from playwright.sync_api import sync_playwright,expect
from datetime import datetime,timedelta,timezone
from pathlib import Path
import os,re
u=os.getenv("SALES_FIX_URL","file:///tmp/sp-fixed/preview/index.html")+"#home"
root=Path("/tmp/sp-fixed")
def action(p,n):return p.locator(f'[data-a="{n}"]:visible').first
def nav(p,n):
 p.evaluate("(n)=>location.hash=n",n)
 expect(p).to_have_url(re.compile("#"+n+"$"))
def sample(p,kind=None):
 if not kind:
  p.get_by_role("button",name="Explore sample dashboard").click();return
 p.get_by_role("button",name="Set up a demo profile").click()
 d=p.locator("dialog[open]")
 if kind=="invite":d.get_by_role("button",name="Try a sample invitation").click()
 if kind=="company":
  d.locator("select[name=choice]").select_option("1");d.get_by_label("Company name").fill("Fictional Shop")
 d.get_by_label("Email address").fill("demo@example.invalid");d.get_by_label("Password",exact=True).fill("demo-only")
 d.get_by_label("I accept the preview terms").check();d.get_by_role("button",name="Continue",exact=True).click()
 d.get_by_role("button",name="Open sample confirmation link").click()
def empty_promotion(p,err):
 sample(p,"new");action(p,"wish").click()
 d=p.locator("dialog[open]");expect(d.get_by_role("heading",name="Add a customer first")).to_be_visible()
 d.get_by_role("button",name="Add customer",exact=True).click()
 d.get_by_label("Name or nickname").fill("Fictional Shopper");d.get_by_label("Phone",exact=True).fill("0000000123")
 d.get_by_role("button",name="Save customer").click()
 expect(d.get_by_role("heading",name="Add a product first")).to_be_visible()
 d.get_by_role("button",name="Add product",exact=True).click()
 d.get_by_label("Product name").fill("Fictional Curtains");d.get_by_label("Variant").fill("Grey")
 d.get_by_label("Regular price (R)").fill("850");d.get_by_role("button",name="Save product").click()
 expect(d.get_by_role("heading",name="Add a request")).to_be_visible()
 expect(d.locator("select[name=person] option:checked")).to_have_text("Fictional Shopper")
 expect(d.locator("select[name=product] option:checked")).to_contain_text("Fictional Curtains")
 d.get_by_role("button",name="Review request").click();expect(d.get_by_role("heading",name="Confirm permission")).to_be_visible()
 expect(d.get_by_role("checkbox",name="Customer confirmed this request")).not_to_be_checked()
 assert not err,err
def empty_task(p,err):
 sample(p,"new");nav(p,"tasks");action(p,"newtask").click()
 d=p.locator("dialog[open]");expect(d.get_by_role("heading",name="Add a customer first")).to_be_visible()
 d.get_by_role("button",name="Add customer",exact=True).click()
 d.get_by_label("Name or nickname").fill("Fictional Follow-up Buyer");d.get_by_role("button",name="Save customer").click()
 expect(d.get_by_role("heading",name="New follow-up")).to_be_visible()
 expect(d.locator("select[name=person] option:checked")).to_have_text("Fictional Follow-up Buyer")
 d.get_by_label("Task",exact=True).fill("First safe reminder");d.get_by_role("button",name="Save follow-up").click()
 expect(p.get_by_text("First safe reminder",exact=True)).to_be_visible()
 assert not err,err
def dated(p,err):
 sample(p);nav(p,"tasks")
 def add(title,date,time):
  action(p,"newtask").click();d=p.locator("dialog[open]")
  d.get_by_label("Task",exact=True).fill(title)
  d.get_by_label("Due date").fill(date);d.get_by_label("Time",exact=True).fill(time)
  d.get_by_role("button",name="Save follow-up").click()
 add("Early audit follow-up","2026-12-18","08:00")
 for i in range(11):add(f"Later audit follow-up {i+1}","2026-12-18","16:00")
 action(p,"filter:0").click()
 assert "Early audit follow-up" in p.locator("[data-a^='task:']:visible").first.inner_text()
 p.get_by_role("searchbox",name="Find follow-ups").fill("Early audit")
 expect(p.locator("[data-a^='task:']:visible")).to_have_count(1)
 add("Rollover audit follow-up","2026-12-19","14:00")
 expect(p.get_by_text("Rollover audit follow-up",exact=True)).to_be_visible()
 p.clock.set_system_time(datetime(2026,12,19,8,tzinfo=timezone(timedelta(hours=2))))
 p.clock.run_for(32000)
 action(p,"filter:0").click()
 expect(p.get_by_text("Rollover audit follow-up",exact=True)).to_be_visible()
 p.clock.set_system_time(datetime(2027,3,18,8,tzinfo=timezone(timedelta(hours=2))))
 p.clock.run_for(32000)
 action(p,"filter:3").click()
 expect(p.get_by_text("Rollover audit follow-up",exact=True)).to_be_visible()
 assert not err,err
def company(p,err):
 sample(p,"company");p.locator(".spSetupFold > summary").click();p.get_by_role("button",name="Add my product").click()
 d=p.locator("dialog[open]");d.get_by_label("Product or bundle name").fill("Fictional Team Product")
 d.get_by_label("Price (R)",exact=True).fill("850");d.get_by_role("button",name="Save sample product").click()
 nav(p,"products");action(p,"product:0").click()
 expect(d.get_by_role("heading",name="Product & offers")).to_be_visible()
 d.get_by_label("Regular price (R)").fill("900");d.get_by_role("button",name="Save product").click()
 expect(p.get_by_text("R900 · In stock",exact=True)).to_be_visible()
 assert not err,err
def invite(p,err):
 sample(p,"invite");nav(p,"products");action(p,"product:0").click()
 d=p.locator("dialog[open]");expect(d.get_by_role("heading",name="Company product")).to_be_visible()
 expect(d.get_by_text("Only a catalogue manager",exact=False)).to_be_visible()
 expect(d.get_by_role("button",name="Save product")).to_have_count(0)
 assert not err,err
def quote(p,err):
 sample(p);focus=p.get_by_role("button",name="Notifications",exact=True).last;focus.focus()
 p.clock.run_for(3200);card=p.get_by_role("region",name="Quote of the Day")
 expect(card).to_have_count(0)
 focus.evaluate("e=>e.blur()")
 p.clock.run_for(3350)
 expect(card).to_be_visible()
 focus.focus()
 expect(card).to_have_count(0)
 assert not err,err
with sync_playwright() as x:
 for name,fn,width in [("empty promotion",empty_promotion,320),("empty follow-up",empty_task,390),("dated and sorted reminders",dated,390),("company roles",company,1440),("invite read-only",invite,390),("keyboard focus and quote",quote,320)]:
  b=x.chromium.launch(executable_path="/tmp/chromium",args=["--no-sandbox","--no-zygote","--single-process"])
  p=b.new_page(viewport={"width":width,"height":850},reduced_motion="reduce")
  p.set_default_timeout(3500)
  dt=datetime(2026,12,18,7,tzinfo=timezone(timedelta(hours=2)))
  p.clock.install(time=dt);p.clock.pause_at(dt+timedelta(milliseconds=160))
  err=[];net=[];p.on("pageerror",lambda e:err.append(str(e)));p.on("request",lambda r:net.append(r.url) if r.method not in ("GET","HEAD") else None)
  p.goto(u)
  fn(p,err)
  assert not net,net
  assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
  p.screenshot(path=root/("check-"+name.replace(" ","-")+".png"),animations="disabled")
  print(name,"PASS",flush=True);b.close()
