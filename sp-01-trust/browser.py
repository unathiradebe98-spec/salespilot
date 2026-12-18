from playwright.sync_api import sync_playwright,expect
from datetime import datetime,timedelta,timezone
import os,re
u=os.getenv("SALES_TRUST_URL","file:///tmp/sp-01/preview/index.html")+"#home"
with sync_playwright() as p:
 for width in (390,1440):
  b=p.chromium.launch(executable_path="/tmp/chromium",args=["--no-sandbox","--no-zygote","--single-process"])
  page=b.new_page(viewport={"width":width,"height":850})
  page.set_default_timeout(4500)
  t=datetime(2026,12,18,8,tzinfo=timezone(timedelta(hours=2)))
  page.clock.install(time=t);page.clock.pause_at(t+timedelta(milliseconds=180))
  errs=[];out=[];page.on("pageerror",lambda e:errs.append(str(e)))
  page.on("request",lambda r:out.append(r.method) if r.method not in ("GET","HEAD") else None)
  def act(a):page.locator(f'[data-a="{a}"]:visible').first.click()
  def nav(a):page.evaluate("(a)=>location.hash=a",a);expect(page).to_have_url(re.compile("#"+a+"$"))
  page.goto(u);act("demo")
  nav("wishlist");act("bucket:1");act("detail:0")
  d=page.locator("dialog[open]")
  expect(d.get_by_role("heading",name="Permission history")).to_be_visible()
  expect(d.get_by_text("Permission confirmed",exact=False)).to_be_visible()
  act("bought:0");act("bucket:3");act("detail:0")
  expect(d.get_by_text("Purchase logged · request closed",exact=False)).to_be_visible()
  nav("performance")
  expect(page.get_by_text("1 of 1 sample entries",exact=False)).to_be_visible()
  act("sale:0");d.locator("select[name=status]").select_option("3");d.get_by_role("button",name="Save",exact=True).click()
  expect(page.get_by_role("button",name=re.compile("Active sample sales 0"))).to_be_visible()
  act("sampleSaleFilter:1");expect(page.get_by_text("0 of 1 sample entries",exact=False)).to_be_visible()
  act("sampleSaleFilter:4");expect(page.get_by_text("1 of 1 sample entries",exact=False)).to_be_visible()
  nav("board");act("period:1")
  expect(page.get_by_text("Sample leaderboard · All sample sellers · Monthly",exact=True)).to_be_visible()
  expect(page.get_by_role("button",name=re.compile("Sample leader.*Closer_24"))).to_be_visible()
  assert not errs,errs
  assert not out,out
  assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
  print(width,"permission history, sample status filters, genuine fixture period labels and no outbound writes",flush=True)
  b.close()
