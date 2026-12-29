"""Local regular feed video attachment, real decode, remove/reselect and lifetime."""
import os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
preview=Path(sys.argv[1]).resolve().as_uri()
clip=Path(__file__).resolve().parents[1]/"public/videos/city-study.webm"
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None,args=["--no-sandbox"])
    page=browser.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,offline=True)
    requests=[];errors=[]
    page.on("request",lambda r:requests.append(r.url));page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(preview)
    page.get_by_role("navigation",name="Mobile navigation").get_by_role("button",name="Create post").click()
    page.get_by_label("Add video file").set_input_files(clip)
    expect(page.get_by_label("Selected video attachment")).to_be_visible()
    assert page.get_by_label("Selected video attachment").evaluate("(v)=>v.duration>1 && v.videoWidth>0")
    page.get_by_role("button",name="Remove video attachment").click()
    expect(page.get_by_label("Selected video attachment")).to_have_count(0)
    expect(page.get_by_role("button",name="Post",exact=True)).to_be_disabled()
    page.get_by_label("Add video file").set_input_files(clip)
    expect(page.get_by_label("Selected video attachment")).to_be_visible()
    page.get_by_role("textbox",name="Create a post").fill("My regular video")
    page.get_by_role("button",name="Post",exact=True).click()
    post=page.locator("article.post").filter(has_text="My regular video")
    expect(post.get_by_label("Post video",exact=True)).to_be_visible()
    expect(post.get_by_text("Local video preview · not uploaded")).to_be_visible()
    post.get_by_label("Post video",exact=True).evaluate("(v)=>v.play()")
    assert post.get_by_label("Post video",exact=True).evaluate("(v)=>v.duration>1 && v.videoWidth>0")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    if os.getenv("FLIXIO_SCREENSHOT_DIR"):page.screenshot(path=str(Path(os.environ["FLIXIO_SCREENSHOT_DIR"])/"feed-video-mobile.png"),full_page=True)
    page.get_by_role("navigation",name="Mobile navigation").get_by_role("button",name="Profile").click()
    expect(page.get_by_text("My regular video",exact=True)).to_be_visible()
    page.reload()
    page.get_by_role("navigation",name="Mobile navigation").get_by_role("button",name="Feed").click()
    expect(page.get_by_text("My regular video",exact=True)).to_have_count(0)
    # Video-only post and invalid content on narrow screen.
    narrow=browser.new_page(viewport={"width":320,"height":740},is_mobile=True,has_touch=True,offline=True)
    narrow.goto(preview)
    narrow.get_by_role("navigation",name="Mobile navigation").get_by_role("button",name="Create post").click()
    narrow.get_by_label("Add video file").set_input_files({"name":"invalid.mp4","mimeType":"video/mp4","buffer":b"not video"})
    expect(narrow.get_by_role("alert")).to_contain_text("could not be played")
    narrow.get_by_label("Add video file").set_input_files(clip)
    expect(narrow.get_by_label("Selected video attachment")).to_be_visible()
    narrow.get_by_role("button",name="Post",exact=True).click()
    expect(narrow.get_by_text("Local video preview · not uploaded")).to_be_visible()
    assert narrow.evaluate("document.documentElement.scrollWidth<=innerWidth")
    assert not [r for r in requests if r.startswith(("http:","https:"))],requests
    assert not errors,errors
    browser.close()
print("Regular feed local video caption/video-only, playback, remove and no-network lifetime passed")
