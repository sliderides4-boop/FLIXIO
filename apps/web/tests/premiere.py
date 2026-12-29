"""Actual offline upload, video decoding, and ballot UI; sample films are clearly labeled."""
import os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
PREVIEW=Path(sys.argv[1]).resolve().as_uri()
VIDEO=Path(__file__).resolve().parents[1]/"public/videos/city-study.webm"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None,args=["--no-sandbox"])
    page=b.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,offline=True)
    requests=[];errors=[]
    page.on("request",lambda r:requests.append(r.url));page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(PREVIEW)
    page.get_by_role("button",name="Enter Premiere").click()
    expect(page.get_by_role("heading",name="Zimbabwe 2040.")).to_be_focused()
    expect(page.get_by_text("MOTION TEST",exact=True)).to_have_count(2)
    video=page.get_by_label("City after light video")
    video.evaluate("(v)=>v.play()")
    assert video.evaluate("(v)=>v.duration > 1 && v.videoWidth > 0")
    page.get_by_role("button",name="Vote for this").first.click()
    expect(page.get_by_text("Vote for City after light?")).to_be_visible()
    page.get_by_role("button",name="Cancel",exact=True).click()
    expect(page.get_by_text("Vote for City after light?")).to_have_count(0)
    page.get_by_role("button",name="Vote for this").last.click()
    page.get_by_role("button",name="Confirm ballot").click()
    expect(page.get_by_text("Current leader: The water remembers")).to_be_visible()
    expect(page.get_by_role("button",name="Your vote")).to_be_disabled()
    expect(page.get_by_role("button",name="Vote for this")).to_be_disabled()
    page.get_by_role("button",name="Create a film").click()
    expect(page.get_by_role("button",name="Make with AI")).to_have_attribute("aria-pressed","true")
    expect(page.get_by_role("link",name="Open PixVerse")).to_have_attribute("href","https://app.pixverse.ai/")
    page.get_by_role("textbox",name="Video prompt").fill("Imagine an elevated solar-powered tram.")
    page.get_by_role("button",name="Copy prompt").click()
    expect(page.get_by_role("status")).to_be_visible()
    page.get_by_role("textbox",name="Film title").fill("Solar tram")
    page.get_by_label("Choose video from device").set_input_files(VIDEO)
    expect(page.get_by_label("Your video preview")).to_be_visible()
    expect(page.get_by_role("button",name="Add to local preview")).to_be_disabled()
    page.get_by_role("checkbox").check()
    page.get_by_role("button",name="Add to local preview").click()
    expect(page.get_by_role("heading",name="Solar tram")).to_be_visible()
    expect(page.get_by_text("AI · CREATOR DECLARED")).to_be_visible()
    expect(page.get_by_role("button",name="Your video")).to_be_disabled()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    if os.getenv("FLIXIO_SCREENSHOT_DIR"):
        page.screenshot(path=str(Path(os.environ["FLIXIO_SCREENSHOT_DIR"])/"premiere-mobile.png"),full_page=True)
    # New session, alternate original-video workflow and invalid upload.
    narrow=b.new_page(viewport={"width":320,"height":740},is_mobile=True,has_touch=True,offline=True,reduced_motion="reduce")
    narrow.goto(PREVIEW);narrow.get_by_role("button",name="Enter Premiere").click()
    narrow.get_by_role("button",name="Create a film").click()
    narrow.get_by_role("button",name="Make it yourself").click()
    expect(narrow.get_by_role("textbox",name="Video prompt")).to_have_count(0)
    narrow.get_by_label("Choose video from device").set_input_files({"name":"fake.mp4","mimeType":"video/mp4","buffer":b"not a video"})
    expect(narrow.get_by_role("alert")).to_contain_text("could not be played")
    assert narrow.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not [x for x in requests if x.startswith(("https:","http:"))],requests
    assert not errors,errors
    b.close()
print("Premiere offline playback, one ballot, AI prompt, real file upload and 320px passed")
