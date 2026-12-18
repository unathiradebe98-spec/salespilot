from datetime import datetime
from os import environ
from playwright.sync_api import sync_playwright, expect
origin=environ.get("QUOTE_NOTICE_URL","file:///tmp/sp-notice/check/preview/index.html")+"#home"
original="file:///tmp/sp-notice/original-reference/index.html#home"
with sync_playwright() as p:
 for width, motion in [(320,"reduce"),(390,"no-preference"),(1440,"no-preference")]:
  b=p.chromium.launch(executable_path="/tmp/chromium",args=["--no-sandbox","--no-zygote","--single-process","--autoplay-policy=user-gesture-required"])
  page=b.new_page(viewport={"width":width,"height":850},reduced_motion=motion)
  page.set_default_timeout(5000)
  page.clock.install(time=datetime.fromisoformat("2026-12-18T16:00:00+02:00"))
  page.add_init_script("window.chimes=0; Math.random=()=>0; const spStart=OscillatorNode.prototype.start; OscillatorNode.prototype.start=function(...a){window.chimes++;return spStart.apply(this,a)}")
  errors=[]
  page.on("pageerror",lambda err:errors.append(str(err)))
  page.goto(original)
  welcome=page.locator("#app").inner_html()
  page.get_by_role("button",name="Explore sample dashboard").click()
  baseline=page.locator("#app").inner_html()
  page.goto(origin)
  assert page.locator("#app").inner_html()==welcome
  expect(page.locator(".spDailyNotice")).to_have_count(0)
  page.get_by_role("button",name="Explore sample dashboard").click()
  card=page.get_by_role("region",name="Quote of the Day")
  assert page.locator("#app").inner_html()==baseline
  page.clock.run_for(1000)
  expect(card).to_have_count(0)
  quick=page.get_by_role("button",name="Quick actions")
  if quick.is_visible():
   quick.click()
   expect(page.locator("dialog[open]")).to_be_visible()
   page.clock.run_for(3500)
   expect(card).to_have_count(0)
   page.keyboard.press("Escape")
  page.clock.run_for(3350)
  expect(card).to_be_visible()
  assert page.locator("#app").inner_html()==baseline
  assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
  assert card.bounding_box()["height"] <= 850*.52+1
  if motion=="reduce": assert card.evaluate("el=>getComputedStyle(el).animationName")=="none"
  assert page.evaluate("window.chimes")==2
  quote=card.locator("blockquote").inner_text()
  original_topic=card.locator("small").inner_text()
  action,weight={320:("♡ Love",2),390:("👍 Like",1),1440:("👎 Dislike",-1)}[width]
  card.get_by_role("button",name=action,exact=True).click()
  expect(card).to_be_visible()
  selected=card.locator("[aria-pressed=true]")
  expect(selected).to_contain_text({2:"Loved",1:"Liked",-1:"Noted"}[weight])
  if weight==2:
   expect(selected.locator(".spDailyReactionMark")).to_have_text("♥")
   assert selected.locator(".spDailyReactionMark").evaluate("e=>getComputedStyle(e).color")=="rgb(190, 24, 67)"
  # A rapid second input must not overwrite the saved reaction.
  card.locator("[data-vote]").last.evaluate("el=>el.click()")
  page.clock.run_for(500)
  if motion=="no-preference":
   expect(card).to_have_class(__import__("re").compile("spDailyLeaving"))
   page.clock.run_for(400)
  expect(card).to_have_count(0)
  data=page.evaluate("JSON.parse(localStorage.getItem('salespilot.original-preview.quote-notice.v1'))")
  assert list(data["votes"].values())==[weight], data
  page.reload()
  page.get_by_role("button",name="Explore sample dashboard").click()
  page.clock.run_for(3350)
  expect(card).to_have_count(0)
  page.clock.set_system_time(datetime.fromisoformat("2026-12-19T00:01:00+02:00"))
  page.reload()
  page.get_by_role("button",name="Explore sample dashboard").click()
  page.clock.run_for(3400)
  expect(card).to_be_visible()
  assert card.locator("blockquote").inner_text()!=quote
  if weight<0: assert card.locator("small").inner_text()!=original_topic
  else: assert card.locator("small").inner_text()==original_topic
  card.get_by_text("Quote settings",exact=True).click()
  expect(card.get_by_label("Faith & God quotes")).not_to_be_checked()
  page.keyboard.press("Escape")
  expect(card).to_have_count(0)
  after=page.evaluate("JSON.parse(localStorage.getItem('salespilot.original-preview.quote-notice.v1'))")
  assert after["votes"]==data["votes"]
  assert not errors,errors
  print(f"{width}px: identical original welcome/Home DOM; delayed overlay, chime, instant reaction dismissal, next-day choice, neutral Close, and no navigation shift")
  b.close()
