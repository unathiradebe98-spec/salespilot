from playwright.sync_api import sync_playwright, expect
from os import environ
import re
u=environ.get("FOLD_URL","file:///tmp/sp-onboarding-review/preview/index.html")+"#home"
with sync_playwright() as p:
 for width,touch in [(320,True),(390,True),(1440,False)]:
  b=p.chromium.launch(executable_path="/tmp/chromium",args=["--no-sandbox","--no-zygote","--single-process"])
  page=b.new_page(viewport={"width":width,"height":850},has_touch=touch)
  page.set_default_timeout(4000)
  page.goto(u)
  page.get_by_role("button",name="Set up a demo profile").click()
  initial=page.locator("dialog[open]")
  initial.get_by_label("Email address").fill("demo@example.invalid")
  initial.get_by_label("Password",exact=True).fill("sample-pass")
  initial.get_by_label("I accept the preview terms").check()
  initial.get_by_role("button",name="Continue",exact=True).click()
  initial.get_by_role("button",name="Open sample confirmation link").click()
  row=page.locator("details.spSetupFold")
  summary=row.locator("summary")
  expect(summary).to_be_visible()
  expect(summary).to_contain_text("Next: Add your first customer")
  assert row.evaluate("e=>!e.open")
  assert row.bounding_box()["height"]<100
  assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
  summary.focus()
  page.keyboard.press("Enter")
  expect(row.get_by_role("button",name="Add your first customer")).to_be_visible()
  expect(row.get_by_role("region",name="Store setup",exact=True)).to_be_visible()
  assert row.evaluate("e=>e.open")
  if touch:
   rect=summary.bounding_box()
   c=page.context.new_cdp_session(page)
   x=round(rect["x"]+rect["width"]*.6);y=round(rect["y"]+rect["height"]*.65)
   c.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":x,"y":y}]})
   for step in range(1,6):
    c.send("Input.dispatchTouchEvent",{"type":"touchMove","touchPoints":[{"x":x,"y":y-step*16}]})
   c.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
  else:
   summary.click()
  expect(row).not_to_have_attribute("open",re.compile(".*"))
  assert row.evaluate("e=>!e.open")
  assert row.bounding_box()["height"]<100
  summary.click()
  expect(row.get_by_role("button",name="Try a sample")).to_be_visible()
  row.get_by_role("button",name="Try a sample").click()
  page.get_by_role("button",name="Simulate restock").click()
  page.get_by_role("button",name="Done",exact=True).click()
  expect(row.get_by_text("1 of 2 steps",exact=True)).to_be_visible()
  assert page.evaluate("getComputedStyle(document.body).overflowY")!="hidden"
  page.evaluate("scrollTo(0,400)")
  assert page.evaluate("scrollY")>0
  b.close()
  print(width,"starts compact; keyboard, tap or physical swipe, guide state and normal scroll passed")
