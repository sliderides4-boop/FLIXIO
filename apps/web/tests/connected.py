"""Closed-preview UI regression: mock Auth/Data API; no real credentials or users."""
import os,json,time,base64
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
BASE=os.environ.get("FLIXIO_TEST_URL","http://127.0.0.1:4176")
UID="00000000-0000-4000-8000-000000000001"
PID="00000000-0000-4000-8000-000000000002"
SPARK_PARENT="00000000-0000-4000-8000-000000000003"
SPARK_CHILD="00000000-0000-4000-8000-000000000004"
def b64(v):return base64.urlsafe_b64encode(json.dumps(v).encode()).decode().rstrip("=")
token=b64({"typ":"JWT","alg":"HS256"})+"."+b64({"sub":UID,"exp":int(time.time())+3600,"role":"authenticated"})+".test"
user={"id":UID,"aud":"authenticated","role":"authenticated","email":"tester@example.invalid","email_confirmed_at":"2026-12-01T00:00:00Z","app_metadata":{"provider":"email","providers":["email"]},"user_metadata":{},"created_at":"2026-12-01T00:00:00Z"}
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None,args=["--no-sandbox"])
    page=browser.new_page(viewport={"width":390,"height":844})
    entries=[{"id":SPARK_PARENT,"author_id":"00000000-0000-4000-8000-000000000005","body":"Market stories","topic":"Culture","status":"approved","spark_id":"local-lens","parent_id":None,"created_at":"2026-12-27T12:00:00Z"}]
    errors=[]
    page.on("pageerror",lambda error:errors.append(str(error)))
    page.route("**/api/public-config",lambda route:route.fulfill(json={"supabase_url":"https://demo.supabase.co","publishable_key":"sb_publishable_dummy","closed_preview":True}))
    def auth(route):
        if route.request.method=="OPTIONS":
            route.fulfill(status=204,headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"POST,GET,OPTIONS"})
        elif "/token?" in route.request.url:
            route.fulfill(json={"access_token":token,"token_type":"bearer","expires_in":3600,"expires_at":int(time.time())+3600,"refresh_token":"mock-refresh","user":user},headers={"Access-Control-Allow-Origin":"*"})
        elif "/logout?" in route.request.url:
            route.fulfill(status=204,headers={"Access-Control-Allow-Origin":"*"})
        else:
            route.fulfill(json=user,headers={"Access-Control-Allow-Origin":"*"})
    page.route("https://demo.supabase.co/auth/v1/**",auth)
    allowed=[False]
    def feed(route):
        assert route.request.headers.get("authorization")=="Bearer "+token
        if not allowed[0]:return route.fulfill(status=403,json={"detail":"Closed preview access required"})
        if route.request.method=="POST":
            payload=route.request.post_data_json
            if "story" in payload:
                assert set(payload)=={"body","topic","story"} and len(payload["story"])==13
                post_id="00000000-0000-4000-8000-000000000007"
            elif "spark_id" in payload:
                assert set(payload)=={"body","topic","spark_id","parent_id"}
                assert payload["spark_id"]=="local-lens" and payload["parent_id"]==SPARK_PARENT
                post_id=SPARK_CHILD
            else:
                assert set(payload)=={"body","topic"}
                post_id=PID
            item={"id":post_id,"author_id":UID,**payload,"status":"pending","created_at":"2026-12-27T12:00:00Z"}
            entries.append(item)
            route.fulfill(status=201,json=item)
        else:
            is_story="kind=story" in route.request.url
            route.fulfill(json=[e for e in entries if bool(e.get("story"))==is_story])
    page.route("**/api/posts?limit=50&kind=*",feed)
    page.route("**/api/posts",feed)
    def delete(route):
        assert route.request.headers.get("authorization")=="Bearer "+token
        assert route.request.method=="DELETE"
        entries[:]=[x for x in entries if x["id"]!=PID];route.fulfill(status=204)
    page.route("**/api/posts/"+PID,delete)
    page.goto(BASE)
    expect(page.get_by_role("heading",name="Don’t just watch. Change the story.")).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    if os.getenv("FLIXIO_SCREENSHOT_DIR"):
        page.screenshot(path=str(Path(os.environ["FLIXIO_SCREENSHOT_DIR"]) / "flixio-welcome-mobile.png"),full_page=True)
        page.set_viewport_size({"width":1440,"height":900})
        page.screenshot(path=str(Path(os.environ["FLIXIO_SCREENSHOT_DIR"]) / "flixio-welcome-desktop.png"),full_page=True)
        page.set_viewport_size({"width":390,"height":844})
    page.get_by_label("Email",exact=True).fill("tester@example.invalid")
    page.get_by_label("Password",exact=True).fill("dummy12345")
    page.get_by_role("button",name="Sign in",exact=True).click()
    expect(page.get_by_text("This account has not been approved for the closed preview.")).to_be_visible()
    allowed[0]=True
    page.get_by_role("button",name="Retry access").click()
    expect(page.get_by_role("heading",name="Don't just watch. Change the story.")).to_be_visible()
    page.get_by_role("button",name="Make a drop").click()
    page.get_by_role("textbox",name="Story title").fill("Connected drop")
    for field in ["Opening scene","First choice A","First choice B"]:
        page.get_by_role("textbox",name=field,exact=True).fill(field+" test")
    page.get_by_role("button",name="Next path").click()
    for field in ["Scene if A","Choice A1","Choice A2","Ending A1","Ending A2"]:
        page.get_by_role("textbox",name=field,exact=True).fill(field+" test")
    page.get_by_role("button",name="Next path").click()
    for field in ["Scene if B","Choice B1","Choice B2","Ending B1","Ending B2"]:
        page.get_by_role("textbox",name=field,exact=True).fill(field+" test")
    page.get_by_role("button",name="Submit for review").click()
    expect(page.get_by_role("heading",name="Connected drop")).to_be_visible()
    expect(page.get_by_text("Submitted. Your drop awaits review.",exact=True)).to_be_visible()
    page.get_by_role("button",name="Feed",exact=True).click()
    expect(page.get_by_role("heading",name="No posts yet")).to_be_visible()
    page.get_by_role("textbox",name="Write a staging post").fill("Real feed test")
    page.get_by_role("button",name="Submit",exact=True).click()
    expect(page.get_by_text("Real feed test",exact=True)).to_be_visible()
    expect(page.get_by_text("pending",exact=True)).to_be_visible()
    page.once("dialog",lambda d:d.accept())
    page.get_by_role("button",name="Delete your staging post").click()
    expect(page.get_by_role("heading",name="No posts yet")).to_be_visible()
    page.get_by_role("button",name="Sparks",exact=True).click()
    expect(page.get_by_text("Market stories",exact=True)).to_be_visible()
    page.get_by_role("button",name="Build on this",exact=True).click()
    page.get_by_role("textbox",name="Your Spark contribution").fill("A new market perspective")
    page.get_by_role("button",name="Pass the Spark",exact=True).click()
    expect(page.get_by_text("A new market perspective",exact=True)).to_be_visible()
    expect(page.get_by_text("pending",exact=True)).to_be_visible()
    expect(page.get_by_role("button",name="Build on this",exact=True)).to_have_count(1)
    page.get_by_role("button",name="Sign out",exact=True).click()
    expect(page.get_by_role("button",name="Sign in",exact=True)).to_be_visible()
    assert not errors,errors
    browser.close()
print("Mocked Auth + staging-feed browser flow passed")
