from playwright.sync_api import sync_playwright,expect
import re,os
u=os.getenv("SALES_PERF_URL","file:///tmp/sp-03/after/preview/index.html")+"#home"
with sync_playwright() as p:
 for width in (320,390,1440):
  b=p.chromium.launch(executable_path="/tmp/chromium",args=["--no-sandbox","--no-zygote","--single-process"])
  page=b.new_page(viewport={"width":width,"height":850})
  page.set_default_timeout(3800)
  page.add_init_script("""{const D=Date, ms=D.parse('2026-12-18T05:00:00Z');window.Date=class extends D{constructor(...a){super(...(a.length?a:[ms]))}static now(){return ms}};}""")
  err=[]
  page.on("pageerror",lambda e:err.append(str(e)))
  page.goto(u);page.locator('[data-a="demo"]').click()
  page.evaluate("""()=>{people=Array.from({length:1000},(_,i)=>({name:'Synthetic Person '+String(i).padStart(4,'0'),phone:'000000'+String(i).padStart(4,'0'),product:i,notes:[]}));
  products=people.map((_,i)=>({name:'Synthetic Item '+String(i).padStart(4,'0'),variant:'Sample SKU '+i,price:850+i,stock:true,restock:0}));
  tasks=people.map((_,i)=>({i,title:'Synthetic Reminder '+String(i).padStart(4,'0'),dueDate:taskDay(),when:i%2?'14:00':'08:00'}));wishes=[];cases=[];render()}""")
  def go(a):
   page.evaluate("(a)=>location.hash=a",a)
   expect(page).to_have_url(re.compile("#"+a+"$"))
  def close_quote():
   button=page.get_by_role("button",name="Close quote")
   if button.is_visible():button.click()
  for route,action,field in (("customers","customer","Search customers"),("products","product","Search catalogue"),("tasks","task","Find follow-ups")):
   go(route);close_quote()
   items=page.locator(f'[data-a^="{action}:"]:visible')
   expect(items).to_have_count(30)
   assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
   page.get_by_role("button",name="Next page",exact=True).click()
   expect(page.get_by_text("Showing 31–60 of 1,000",exact=True)).to_be_visible()
   q=page.get_by_role("searchbox",name=field);q.fill("0998")
   expect(items).to_have_count(1)
   expect(page.get_by_text("Showing 1–1 of 1",exact=True)).to_be_visible()
   q.fill("")
   expect(items).to_have_count(30)
   expect(page.get_by_text("Showing 1–30 of 1,000",exact=True)).to_be_visible()
  go("home");close_quote()
  expect(page.get_by_text("This tab · South Africa time",exact=True)).to_be_visible()
  expect(page.locator("[data-a=target]:visible")).to_contain_text("0 / 20")
  page.locator('[data-a=record]:visible').first.click()
  d=page.locator("dialog[open]");d.get_by_label("Private note").fill("Fictional customer requested measurements")
  d.get_by_role("button",name="Save interaction").click();go("home")
  expect(page.locator("[data-a=target]:visible")).to_contain_text("1 / 20")
  assert not err,err
  print(width,"bounded pagination, full-dataset search, reset, genuine per-day interaction counter passed",flush=True)
  b.close()
