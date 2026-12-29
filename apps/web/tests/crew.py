"""End-to-end local and independent-browser Crew relay (no API or real users)."""
import os,sys,struct
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
BASE=os.environ.get("FLIXIO_TEST_URL","http://127.0.0.1:4176")
def pick(page,first,second):
    page.get_by_role("button",name=first,exact=True).click()
    page.get_by_role("button",name=second,exact=True).click()
def picture(page,name):
    if os.getenv("FLIXIO_SCREENSHOT_DIR"):
        page.screenshot(path=str(Path(os.environ["FLIXIO_SCREENSHOT_DIR"])/name),animations="disabled")
def copy_fallback(page,name,expected):
    page.evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>Promise.reject(new Error('denied'))}})")
    page.get_by_role("button",name=name,exact=True).click()
    message=page.get_by_role("textbox",name="Copyable crew message").input_value()
    assert message.endswith(expected),message
    assert "Follow the clue" not in message and "Ask at the cafe" not in message
    return message.split(" ")[-1]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None,args=["--no-sandbox"])
    local=browser.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,offline=True)
    requests=[];errors=[]
    local.on("request",lambda r:requests.append(r.url));local.on("pageerror",lambda e:errors.append(str(e)))
    local.goto(Path(sys.argv[1]).resolve().as_uri())
    local.get_by_role("button",name="Start Crew",exact=True).click()
    expect(local.get_by_role("heading",name="Start a Crew.")).to_be_focused()
    expect(local.get_by_role("button",name="Across phones",exact=False)).to_have_count(0)
    local.get_by_role("button",name="Player 1, start").click()
    pick(local,"A Follow the clue","A Ask at the cafe")
    expect(local.get_by_role("heading",name="Pass the screen.")).to_be_focused()
    expect(local.get_by_text("The barista recognises the sketch.",exact=False)).to_have_count(0)
    local.get_by_role("button",name="Player 2, start").click()
    pick(local,"B Catch the bus","A Ask about the melody")
    expect(local.get_by_role("heading",name="Pass the screen.")).to_be_visible()
    expect(local.get_by_text("The stranger turns out",exact=False)).to_have_count(0)
    local.get_by_role("button",name="Player 3, start").click()
    pick(local,"A Follow the clue","A Ask at the cafe")
    expect(local.get_by_role("heading",name="The Crew reveal is ready.")).to_be_focused()
    assert local.get_by_label("Story path map").count()==0
    local.get_by_role("button",name="3 endings",exact=True).click()
    expect(local.get_by_role("button",name="3 endings",exact=True)).to_have_attribute("aria-pressed","true")
    picture(local,"crew-prediction-mobile.png")
    local.get_by_role("button",name="Reveal crew result").click()
    expect(local.get_by_role("heading",name="One story. 2 endings.")).to_be_focused()
    expect(local.get_by_text("More in sync than you thought.")).to_be_visible()
    expect(local.get_by_text("CHOICE A · 2/3")).to_be_visible()
    expect(local.get_by_text("CHOICE B · 1/3")).to_be_visible()
    expect(local.get_by_text("Not explored",exact=True)).to_have_count(2)
    expect(local.get_by_label("Story path map").get_by_text("P2",exact=True)).to_have_count(2)
    expect(local.get_by_role("button",name="Ending 01 2 routes")).to_be_visible()
    expect(local.get_by_role("button",name="Ending 03 1 route")).to_be_visible()
    expect(local.get_by_text("The barista recognises",exact=False)).to_have_count(0)
    local.get_by_role("button",name="Ending 01 2 routes").click()
    expect(local.get_by_text("The barista recognises",exact=False)).to_be_visible()
    expect(local.get_by_role("button",name="Copy crew reveal")).to_have_count(0)
    assert local.evaluate("document.documentElement.scrollWidth <= innerWidth")
    picture(local,"crew-offline-mobile.png")
    with local.expect_download() as downloaded:
        local.get_by_role("button",name="Save crew card").click()
    card=downloaded.value
    assert card.suggested_filename=="FLIXIO-Crew-result.png"
    png=Path(card.path()).read_bytes()
    assert png[:8]==b"\x89PNG\r\n\x1a\n" and struct.unpack(">II",png[16:24])==(1080,1350)
    if os.getenv("FLIXIO_SCREENSHOT_DIR"):
        card.save_as(str(Path(os.environ["FLIXIO_SCREENSHOT_DIR"])/"FLIXIO-Crew-Result-Card.png"))
    assert not [x for x in requests if x.startswith(("http:","https:"))],requests
    # Start a four-player link relay on a separate browser page.
    ctx=browser.new_context(permissions=["clipboard-read","clipboard-write"],viewport={"width":1440,"height":900})
    sender=ctx.new_page()
    sender.goto(BASE+"/?drop=after-hours")
    sender.get_by_role("button",name="All drops").click()
    sender.get_by_role("button",name="Start Crew",exact=True).click()
    sender.get_by_role("button",name="4 players").click()
    sender.get_by_role("button",name="Across phones",exact=False).click()
    picture(sender,"crew-setup-desktop.png")
    sender.get_by_role("button",name="Player 1, start").click()
    pick(sender,"A Follow the clue","A Ask at the cafe")
    expect(sender.get_by_role("heading",name="Your turn is sealed.")).to_be_visible()
    expect(sender.get_by_text("The barista recognises",exact=False)).to_have_count(0)
    sender.get_by_role("button",name="Copy next turn").click()
    expect(sender.get_by_role("status").filter(has_text="Next-turn link copied")).to_be_visible()
    exact=sender.evaluate("navigator.clipboard.readText()").split(" ")[-1]
    assert exact==BASE+"/?drop=after-hours#crew=4.amber"
    # Distinct signed-out contexts, not just clicking multiple times in one browser.
    request2=[]
    friend2=browser.new_page(viewport={"width":320,"height":740},is_mobile=True,has_touch=True)
    friend2.on("request",lambda r:request2.append(r.url))
    friend2.goto(exact)
    expect(friend2.get_by_text("PLAYER 2 OF 4",exact=True)).to_be_visible()
    pick(friend2,"A Follow the clue","B Follow the mural")
    expect(friend2.get_by_role("heading",name="Your turn is sealed.")).to_be_visible()
    assert not any("/api/public-config" in r for r in request2),request2
    assert friend2.evaluate("document.documentElement.scrollWidth <= innerWidth")
    link2=copy_fallback(friend2,"Copy next turn",BASE+"/?drop=after-hours#crew=4.amber.jade")
    friend3=browser.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True)
    friend3.goto(link2);expect(friend3.get_by_text("PLAYER 3 OF 4",exact=True)).to_be_visible()
    pick(friend3,"B Catch the bus","A Ask about the melody")
    link3=copy_fallback(friend3,"Copy next turn",BASE+"/?drop=after-hours#crew=4.amber.jade.indigo")
    friend4=browser.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True)
    friend4.add_init_script("Object.defineProperty(navigator,'share',{configurable:true,value:async function(data){window.__crewShare=data}})")
    friend4.goto(link3);expect(friend4.get_by_text("PLAYER 4 OF 4",exact=True)).to_be_visible()
    pick(friend4,"B Catch the bus","B Keep the envelope")
    expect(friend4.get_by_role("heading",name="The Crew reveal is ready.")).to_be_visible()
    expect(friend4.get_by_role("button",name="Ending 01 1 route")).to_have_count(0)
    friend4.get_by_role("button",name="Reveal crew result").click()
    expect(friend4.get_by_role("heading",name="One story. 4 endings.")).to_be_visible()
    for number in range(1,5):expect(friend4.get_by_role("button",name=f"Ending 0{number} 1 route")).to_be_visible()
    friend4.get_by_role("button",name="Share crew result").click()
    receipt=friend4.evaluate("window.__crewShare.url")
    assert receipt==BASE+"/?drop=after-hours#crewresult=4.amber.jade.indigo.coral"
    assert copy_fallback(friend4,"Copy crew reveal",receipt)==receipt
    # Original inviter receives completed receipt without replay.
    sender.goto(receipt);expect(sender.get_by_role("heading",name="The Crew reveal is ready.")).to_be_visible()
    expect(sender.get_by_role("button",name="Ending 01 1 route")).to_have_count(0)
    sender.get_by_role("button",name="4 endings",exact=True).click()
    sender.get_by_role("button",name="Reveal crew result").click()
    expect(sender.get_by_role("heading",name="One story. 4 endings.")).to_be_visible()
    expect(sender.get_by_text("Spot on.",exact=True)).to_be_visible()
    expect(sender.get_by_text("CHOICE A · 2/4")).to_be_visible()
    expect(sender.get_by_text("CHOICE B · 2/4")).to_be_visible()
    picture(sender,"crew-reveal-desktop.png")
    sender.goto(BASE+"/?drop=after-hours#crewresult=3.amber.amber.amber")
    sender.get_by_role("button",name="Reveal crew result").click()
    expect(sender.get_by_role("heading",name="The whole crew agreed.")).to_be_visible()
    expect(sender.get_by_role("button",name="Ending 01 3 routes")).to_be_visible()
    expect(sender.get_by_text("CHOICE B · 0/3")).to_be_visible()
    expect(sender.get_by_text("Not explored",exact=True)).to_have_count(3)
    # Invalid, overlong, conflicting and incomplete result fragments never reveal a Crew.
    for hash in ["crew=4.amber.jade.indigo.coral","crewresult=4.amber.jade","crew=3.amber.invalid","crew=4.amber&duo=coral","crewresult=5.amber.amber.amber.amber.amber"]:
        sender.goto(BASE+"/?drop=after-hours#"+hash)
        expect(sender.get_by_text("SOLO PLAY",exact=True)).to_be_visible()
    # Narrow screen result, identical opening then different second choices.
    narrow=browser.new_page(viewport={"width":320,"height":740},is_mobile=True,has_touch=True,reduced_motion="reduce")
    narrow.goto(BASE+"/?drop=after-hours#crewresult=3.amber.amber.jade")
    expect(narrow.get_by_role("heading",name="The Crew reveal is ready.")).to_be_focused()
    expect(narrow.get_by_label("Story path map")).to_have_count(0)
    narrow.keyboard.press("Tab")
    expect(narrow.get_by_role("button",name="1 ending",exact=True)).to_be_focused()
    narrow.keyboard.press("Space")
    narrow.keyboard.press("Tab")
    narrow.keyboard.press("Tab")
    narrow.keyboard.press("Tab")
    expect(narrow.get_by_role("button",name="Reveal crew result")).to_be_focused()
    narrow.keyboard.press("Enter")
    expect(narrow.get_by_role("heading",name="One story. 2 endings.")).to_be_focused()
    expect(narrow.get_by_text("More divided than you thought.")).to_be_visible()
    expect(narrow.get_by_text("Everyone started together",exact=False)).to_be_visible()
    expect(narrow.get_by_text("CHOICE A · 3/3")).to_be_visible()
    expect(narrow.get_by_text("Follow the mural",exact=True)).to_be_visible()
    assert narrow.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert narrow.evaluate("document.querySelector('.crew-map').scrollWidth <= document.querySelector('.crew-map').clientWidth")
    assert not errors,errors
    browser.close()
print("Offline and cross-browser Crew relay, receipt, counts and image passed")
