from playwright.sync_api import sync_playwright, expect
import os
url=os.environ.get("ONBOARD_URL","file:///tmp/sp-onboarding-review/preview/index.html")
with sync_playwright() as p:
 for width,mode in [(320,"individual"),(390,"company"),(1440,"invite")]:
  b=p.chromium.launch(executable_path="/tmp/chromium",args=["--no-sandbox","--no-zygote","--single-process"])
  page=b.new_page(viewport={"width":width,"height":860})
  page.set_default_timeout(4500)
  writes=[]
  def reject_writes(r):
   if r.request.method not in ("GET","HEAD"):
    writes.append(r.request.method);r.abort()
   else:r.continue_()
  page.route("**/*",reject_writes)
  page.goto(url+"#home")
  page.get_by_role("button",name="Set up a demo profile").click()
  d=page.locator("dialog[open]")
  expect(d.get_by_role("heading",name="Create a sample account")).to_be_visible()
  if mode=="invite":
   d.get_by_role("button",name="Try a sample invitation").click()
   expect(d.get_by_text("Sample Retail Team",exact=False)).to_be_visible()
   assert d.get_by_label("Company name").count()==0
  else:
   assert d.get_by_label("Company name").count()==0 or not d.get_by_label("Company name").is_visible()
   if mode=="company":
    d.get_by_label("Workspace type").select_option("1")
    expect(d.get_by_label("Company name")).to_be_visible()
    d.get_by_label("Company name").fill("Sample Test Retail")
  assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
  d.get_by_label("Email address").fill("demo@example.invalid")
  d.get_by_label("Password",exact=True).fill("sample-pass")
  d.get_by_label("I accept the preview terms").check()
  d.get_by_role("button",name="Continue",exact=True).click()
  expect(d.get_by_role("heading",name="Check your email")).to_be_visible()
  d.get_by_role("button",name="Simulate expired link").click()
  expect(d.get_by_text("This sample link has expired.",exact=False)).to_be_visible()
  d.get_by_role("button",name="Resend sample link").click()
  expect(d.get_by_text("Fresh sample link ready.",exact=False)).to_be_visible()
  d.get_by_role("button",name="Open sample confirmation link").click()
  page.locator("details.spSetupFold > summary").click()
  # Allow the existing quote overlay to arrive, then clear it if already shown.
  quote=page.get_by_role("button",name="Close quote")
  if quote.is_visible(): quote.click()
  card=page.get_by_role("region",name="Get started",exact=True)
  if mode=="invite":
   expect(card.get_by_role("button",name="Add your first customer")).to_have_count(0)
  else:
   expect(card.get_by_role("button",name="Add your first customer")).to_be_visible()
   card.get_by_role("button",name="Add your first customer").click()
   d.get_by_label("Name or nickname").fill("Fictional Starter")
   d.get_by_role("button",name="Save customer",exact=True).click()
   page.evaluate("location.hash='home'")
   expect(card.get_by_role("button",name="Add your first customer")).to_have_count(0)
  if quote.is_visible(): quote.click()
  card.get_by_role("button",name="Set your first follow-up").click()
  d.get_by_label("Task",exact=True).fill("Sample follow-up")
  d.get_by_role("button",name="Save follow-up",exact=True).click()
  page.evaluate("location.hash='home'")
  if mode=="invite":
   expect(card).to_have_count(0)
  else:
   expect(card.get_by_role("button",name="Set your first follow-up")).to_have_count(0)
   if quote.is_visible(): quote.click()
   card.get_by_role("button",name="Hide for now").click()
   expect(card).to_have_count(0)
  page.evaluate("location.hash='profile'")
  page.get_by_text("Account & workspace",exact=True).click()
  expect(d.get_by_role("heading",name="Get started")).to_be_visible()
  expect(d.get_by_role("button",name="Set your first follow-up")).to_have_count(0)
  assert writes==[],writes
  assert page.evaluate("JSON.stringify(localStorage)").find("demo@example.invalid")==-1
  assert page.evaluate("JSON.stringify(localStorage)").find("sample-pass")==-1
  b.close()
  print(width,mode,"sign-up, fake confirmation and resend, Home and Settings checklist passed")
