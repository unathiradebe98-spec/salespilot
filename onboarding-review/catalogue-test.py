from playwright.sync_api import sync_playwright, expect
from os import environ
u=environ.get("CATALOGUE_URL","file:///tmp/sp-onboarding-review/preview/index.html")+"#home"
with sync_playwright() as p:
 for width in (320,390,1440):
  b=p.chromium.launch(executable_path="/tmp/chromium",args=["--no-sandbox","--no-zygote","--single-process"])
  page=b.new_page(viewport={"width":width,"height":850})
  page.set_default_timeout(4000)
  outgoing=[]
  def guarded(r):
   if r.request.method not in ("GET","HEAD"):
    outgoing.append(r.request.method);r.abort()
   else:r.continue_()
  page.route("**/*",guarded)
  page.goto(u)
  page.get_by_role("button",name="Set up a demo profile").click()
  initial=page.locator("dialog[open]")
  initial.get_by_label("Email address").fill("demo@example.invalid")
  initial.get_by_label("Password",exact=True).fill("sample-pass")
  initial.get_by_label("I accept the preview terms").check()
  initial.get_by_role("button",name="Continue",exact=True).click()
  initial.get_by_role("button",name="Open sample confirmation link").click()
  page.locator("details.spSetupFold > summary").click()
  g=page.get_by_role("region",name="Store setup",exact=True)
  expect(g.get_by_text("0 of 2 steps",exact=True)).to_be_visible()
  assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
  g.get_by_role("button",name="Try a sample").click()
  d=page.locator("dialog[open]")
  expect(d.get_by_text("Grey curtains",exact=False)).to_be_visible()
  d.get_by_role("button",name="Simulate price drop").click()
  expect(d.get_by_text("Sample follow-up ready",exact=True)).to_be_visible()
  d.get_by_role("button",name="Done",exact=True).click()
  expect(g.get_by_text("1 of 2 steps",exact=True)).to_be_visible()
  if width==320:
   g.get_by_role("button",name="Skip for now").click()
   expect(g).to_have_count(0)
   expect(page.get_by_role("region",name="Get started",exact=True)).to_be_visible()
   page.evaluate("location.hash='profile'")
   page.get_by_text("Account & workspace",exact=True).click()
   expect(d.get_by_role("region",name="Store setup",exact=True)).to_be_visible()
  else:
   g.get_by_role("button",name="Add my product").click()
   d.get_by_label("Product or bundle name").fill("Sample curtain bundle")
   d.get_by_label("Price (R)",exact=True).fill("850")
   d.get_by_role("button",name="Save sample product").click()
   expect(g).to_have_count(0)
   link=page.locator("[data-a=products]").first
   if link.is_visible():link.click()
   else:page.evaluate("location.hash='products'")
   expect(page.get_by_text("Sample curtain bundle",exact=False).first).to_be_visible()
  if width==1440:
   page.reload()
   page.get_by_role("button",name="Set up a demo profile").click()
   d.get_by_role("button",name="Try a sample invitation").click()
   d.get_by_label("Email address").fill("demo@example.invalid")
   d.get_by_label("Password",exact=True).fill("sample-pass")
   d.get_by_label("I accept the preview terms").check()
   d.get_by_role("button",name="Continue",exact=True).click()
   d.get_by_role("button",name="Open sample confirmation link").click()
   page.locator("details.spSetupFold > summary").click()
   expect(g.get_by_role("button",name="Add my product")).to_have_count(0)
   expect(g).to_have_count(0)
   expect(page.locator(".spSetupPrimary")).to_have_text("Set your first follow-up")
  assert not outgoing,outgoing
  b.close()
  print(width,"guide, sample safety, progress, skip or optional-variant product save passed")
