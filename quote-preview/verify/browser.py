from datetime import datetime
from os import environ
from playwright.sync_api import sync_playwright, expect
url=environ.get("QUOTE_URL","file:///tmp/salespilot-quote/index.html")
with sync_playwright() as p:
  for width, reduced in [(320,"reduce"),(390,"no-preference")]:
    browser=p.chromium.launch(executable_path="/tmp/chromium",args=["--no-sandbox","--no-zygote","--single-process"])
    page=browser.new_page(viewport={"width":width,"height":850},reduced_motion=reduced)
    page.clock.set_fixed_time(datetime.fromisoformat("2026-12-18T23:59:00+02:00"))
    errors=[]; requests=[]
    page.on("pageerror",lambda err:errors.append(str(err)))
    page.on("request",lambda req:requests.append(req.url))
    page.goto(url)
    card=page.get_by_role("article",name="Quote of the Day",exact=True)
    expect(card.locator(".spQuoteTopic")).to_have_text("Sales")
    initial=card.locator("blockquote").inner_text()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert page.evaluate("document.activeElement.tagName")== "BODY"
    if reduced=="reduce":
      assert card.locator(".spQuoteBody").evaluate("el=>getComputedStyle(el).animationName")=="none"
    card.get_by_role("button",name="Save").click()
    expect(card.get_by_role("button",name="Save")).to_have_attribute("aria-pressed","true")
    card.get_by_role("button",name="Less like this").click()
    expect(card.get_by_role("status")).to_contain_text("less like")
    card.get_by_role("button",name="Undo reaction").click()
    expect(card.get_by_role("button",name="Less like this")).to_have_attribute("aria-pressed","false")
    card.get_by_role("button",name="Close quote for today").click()
    expect(card.locator("blockquote")).to_have_count(0)
    page.reload()
    expect(card.get_by_role("button",name="Show quote")).to_be_visible()
    expect(card.locator("blockquote")).to_have_count(0)
    card.get_by_role("button",name="Show quote").click()
    expect(card.locator("blockquote")).to_have_text(initial)
    expect(card.get_by_role("button",name="Save")).to_have_attribute("aria-pressed","true")
    card.get_by_role("button",name="More like this").click()
    expect(card.get_by_role("status")).to_contain_text("more like")
    page.get_by_role("button",name="Try tomorrow",exact=True).click()
    expect(card.locator(".spQuoteTopic")).to_have_text("Life & Motivation")
    card.get_by_text("Quote settings & saved quotes").click()
    expect(card.get_by_role("checkbox",name="Faith & God")).not_to_be_checked()
    card.get_by_role("checkbox",name="Faith & God").check()
    card.get_by_role("checkbox",name="Sales",exact=True).uncheck()
    card.get_by_role("checkbox",name="Life & Motivation",exact=True).uncheck()
    expect(card.locator("blockquote")).to_have_count(0)
    page.get_by_role("button",name="Try tomorrow",exact=True).click()
    expect(card.locator(".spQuoteTopic")).to_have_text("Faith & God")
    if width==320:
      card.get_by_text("Quote settings & saved quotes").click()
      card.get_by_role("checkbox",name="Show daily quotes").uncheck()
      expect(card.get_by_text("Daily quotes are off.")).to_be_visible()
      page.get_by_role("button",name="Try tomorrow",exact=True).click()
      expect(card.get_by_text("Daily quotes are off.")).to_be_visible()
      card.get_by_text("Quote settings & saved quotes").click()
      card.get_by_role("button",name="Reset quote preferences and saved quotes").click()
      expect(card.get_by_role("checkbox",name="Faith & God")).not_to_be_checked()
      expect(card.get_by_text("No saved quotes yet.")).to_be_visible()
    page.get_by_role("button",name="Tasks",exact=True).click()
    expect(card).to_have_count(0)
    assert not errors,errors
    assert all(req==url for req in requests),requests
    print(f"{width}px ({reduced}): daily flow, persistence, reactions, opt-in, task non-interruption and zero outbound app requests passed")
    browser.close()
