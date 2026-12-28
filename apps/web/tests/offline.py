"""Check the delivered standalone build, without a backend or network."""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None,args=["--no-sandbox"])
    context=browser.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,offline=True)
    page=context.new_page()
    errors=[]
    requests=[]
    page.on("pageerror",lambda error:errors.append(str(error)))
    page.on("request",lambda request:requests.append(request.url))
    page.goto(Path(sys.argv[1]).resolve().as_uri())
    expect(page.get_by_role("heading",name="One story. Different minds.")).to_be_visible()
    page.get_by_role("button",name="Play together",exact=True).click()
    page.get_by_role("button",name="A Follow the clue").click()
    page.get_by_role("button",name="A Ask at the cafe").click()
    expect(page.get_by_role("heading",name="Pass the screen.")).to_be_visible()
    page.get_by_role("button",name="Player 2, start").click()
    page.get_by_role("button",name="B Catch the bus").click()
    page.get_by_role("button",name="B Keep the envelope").click()
    expect(page.get_by_role("heading",name="Two minds. Two endings.")).to_be_visible()
    expect(page.get_by_role("button",name="Copy challenge")).to_have_count(0)
    expect(page.get_by_text("2 / 4 discovered")).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not [r for r in requests if r.startswith(("http:","https:"))], requests
    assert not errors, errors
    if os.getenv("FLIXIO_SCREENSHOT_DIR"):
        page.screenshot(path=str(Path(os.environ["FLIXIO_SCREENSHOT_DIR"]) / "split-offline.png"),full_page=True,animations="disabled")
    browser.close()
print("Standalone offline Split passed without network access")
