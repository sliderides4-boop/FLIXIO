"""Closed-preview UI regression: mock Auth/Data API; no real credentials or users."""
import os,json,time,base64
from urllib.parse import urlparse,parse_qs
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
BASE=os.environ.get("FLIXIO_TEST_URL","http://127.0.0.1:4176")
UID="00000000-0000-4000-8000-000000000001"
PID="00000000-0000-4000-8000-000000000002"
VIDPID="00000000-0000-4000-8000-000000000019"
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
    reservation_attempts=[]
    def feed(route):
        assert route.request.headers.get("authorization")=="Bearer "+token
        if not allowed[0]:return route.fulfill(status=403,json={"detail":"Closed preview access required"})
        if route.request.method=="POST":
            payload=route.request.post_data_json
            if payload.get("has_video"):
                assert set(payload)=={"body","topic","has_video","video_request_id"}
                request_id=payload["video_request_id"]
                assert request_id
                reservation_attempts.append(request_id)
                previous=next((e for e in entries if e.get("video_request_id")==request_id),None)
                if previous:return route.fulfill(status=201,json=previous)
                assert not any(e["id"]==VIDPID for e in entries)
                post_id=VIDPID
                payload={"body":payload["body"],"topic":payload["topic"],"media_path":UID+"/"+VIDPID,"video_slot":1,"video_request_id":request_id}
            elif "story" in payload:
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
            if post_id==VIDPID and len(reservation_attempts)==1:return route.abort("failed")
            route.fulfill(status=201,json=item)
        else:
            is_story="kind=story" in route.request.url
            route.fulfill(json=[e for e in entries if bool(e.get("story"))==is_story])
    page.route("**/api/posts?limit=50&kind=*",feed)
    page.route("**/api/posts",feed)
    def delete(route):
        assert route.request.headers.get("authorization")=="Bearer "+token
        assert route.request.method=="DELETE"
        entries[:]=[x for x in entries if x["id"]!=route.request.url.rsplit("/",1)[-1]];route.fulfill(status=204)
    page.route("**/api/posts/"+PID,delete)
    page.route("**/api/posts/"+VIDPID,delete)
    page.goto(BASE)
    expect(page.get_by_role("heading",name="Make it. Premiere it.")).to_be_visible()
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
    expect(page.get_by_role("heading",name="Make it. Premiere it.")).to_be_visible()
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
    # Regular feed video: reserve once, fail uploading, retry without duplicate, play and delete.
    post_clip=Path(__file__).resolve().parents[1]/"public/videos/city-study.webm"
    upload_attempts=[];storage_deleted=[]
    cors_post={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"GET,POST,DELETE,OPTIONS"}
    def post_storage(route):
        method=route.request.method;url=route.request.url
        if method=="OPTIONS":return route.fulfill(status=204,headers=cors_post)
        if method=="GET":return route.fulfill(body=post_clip.read_bytes(),content_type="video/webm",headers=cors_post)
        assert route.request.headers.get("authorization")=="Bearer "+token
        if method=="DELETE":
            assert route.request.post_data_json=={"prefixes":[UID+"/"+VIDPID]}
            storage_deleted.append(True);return route.fulfill(json=[],headers=cors_post)
        if "/object/sign/" in url:
            assert route.request.post_data_json=={"expiresIn":300}
            return route.fulfill(json={"signedURL":"/object/sign/flixio-post-videos/mock?token=demo"},headers=cors_post)
        assert method=="POST" and "/object/flixio-post-videos/"+UID+"/"+VIDPID in url
        upload_attempts.append(url)
        if len(upload_attempts)==1:return route.fulfill(status=400,json={"message":"temporary upload failure","error":"test"},headers=cors_post)
        return route.fulfill(json={"Key":"flixio-post-videos/"+UID+"/"+VIDPID},headers=cors_post)
    page.route("https://demo.supabase.co/storage/v1/**/flixio-post-videos**",post_storage)
    page.get_by_role("textbox",name="Write a staging post").fill("A video post")
    page.get_by_label("Add video file").set_input_files(post_clip)
    expect(page.get_by_label("Selected video attachment")).to_be_visible()
    expect(page.get_by_role("button",name="Submit",exact=True)).to_be_disabled()
    page.get_by_role("checkbox",name="I have permission to share this video and its audio.").check()
    page.get_by_role("button",name="Submit",exact=True).click()
    expect(page.get_by_role("alert")).to_contain_text("Reservation response not received")
    expect(page.get_by_role("button",name="Retry submission")).to_be_visible()
    page.get_by_role("button",name="Retry submission").click()
    expect(page.get_by_role("alert")).to_contain_text("Post reserved")
    expect(page.get_by_role("button",name="Retry upload")).to_be_visible()
    page.get_by_role("button",name="Retry upload").click()
    expect(page.get_by_text("Submitted for moderation. Only you can see pending posts.")).to_be_visible()
    expect(page.locator("article.post").get_by_text("A video post",exact=True)).to_be_visible()
    assert len(reservation_attempts)==2 and len(set(reservation_attempts))==1
    assert len(upload_attempts)==2 and len([x for x in entries if x["id"]==VIDPID])==1
    regular_post=page.locator("article.post").filter(has_text="A video post")
    regular_post.get_by_role("button",name="Watch video").click()
    expect(regular_post.get_by_label("Post video",exact=True)).to_be_visible()
    page.once("dialog",lambda d:d.accept())
    regular_post.get_by_role("button",name="Delete your staging post").click()
    expect(page.get_by_text("A video post",exact=True)).to_have_count(0)
    assert len(storage_deleted)==1
    # Lose the reservation response for a video-only post, reload and recover the single pending row.
    reservation_attempts.clear()
    page.get_by_label("Add video file").set_input_files(post_clip)
    expect(page.get_by_label("Selected video attachment")).to_be_visible()
    page.get_by_role("checkbox",name="I have permission to share this video and its audio.").check()
    page.get_by_role("button",name="Submit",exact=True).click()
    expect(page.get_by_role("alert")).to_contain_text("Reservation response not received")
    assert len([x for x in entries if x["id"]==VIDPID])==1
    page.reload()
    page.get_by_label("Email",exact=True).fill("tester@example.invalid")
    page.get_by_label("Password",exact=True).fill("dummy12345")
    page.get_by_role("button",name="Sign in",exact=True).click()
    page.get_by_role("button",name="Feed",exact=True).click()
    expect(page.get_by_text("pending",exact=True)).to_be_visible()
    page.get_by_role("button",name="Resume video upload").click()
    page.get_by_label("Resume video file").set_input_files(post_clip)
    expect(page.get_by_label("Selected video attachment")).to_be_visible()
    page.get_by_role("checkbox",name="I have permission to share this video and its audio.").check()
    page.get_by_role("button",name="Upload reserved video").click()
    expect(page.get_by_text("Video uploaded. Waiting for moderation.")).to_be_visible()
    assert len(reservation_attempts)==1
    assert len([x for x in entries if x["id"]==VIDPID])==1
    page.once("dialog",lambda d:d.accept())
    page.get_by_role("button",name="Delete your staging post").click()
    expect(page.get_by_role("heading",name="No posts yet")).to_be_visible()
    assert len(storage_deleted)==2
    page.get_by_role("button",name="Sparks",exact=True).click()
    expect(page.get_by_text("Market stories",exact=True)).to_be_visible()
    page.get_by_role("button",name="Build on this",exact=True).click()
    page.get_by_role("textbox",name="Your Spark contribution").fill("A new market perspective")
    page.get_by_role("button",name="Pass the Spark",exact=True).click()
    expect(page.get_by_text("A new market perspective",exact=True)).to_be_visible()
    expect(page.get_by_text("pending",exact=True)).to_be_visible()
    expect(page.get_by_role("button",name="Build on this",exact=True)).to_have_count(1)
    # Signed-in Premiere uses the real Supabase request shapes; no actual account/storage writes.
    VIDEO_A="00000000-0000-4000-8000-000000000011"
    VIDEO_B="00000000-0000-4000-8000-000000000012"
    VIDEO_MINE="00000000-0000-4000-8000-000000000013"
    vid_entries=[{"challenge_id":"zim-2040","id":VIDEO_A,"author_id":SPARK_PARENT,"title":"Solar city","creation_mode":"ai","status":"approved","vote_count":0,"media_path":SPARK_PARENT+"/zim-2040","created_at":"2026-12-29T10:00:00Z"},{"challenge_id":"zim-2040","id":VIDEO_B,"author_id":SPARK_CHILD,"title":"Future nature","creation_mode":"original","status":"approved","vote_count":0,"media_path":SPARK_CHILD+"/zim-2040","created_at":"2026-12-29T10:01:00Z"}]
    ballots=[];uploads=[];cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"GET,POST,OPTIONS"}
    def data_api(route):
        method=route.request.method;url=route.request.url
        if method=="OPTIONS": return route.fulfill(status=204,headers=cors)
        assert route.request.headers.get("authorization")=="Bearer "+token
        if "flixio_video_entries" in url:
            if method=="POST":
                data=route.request.post_data_json
                assert data=={"author_id":UID,"challenge_id":"zim-2040","title":"My short film","creation_mode":"original"}
                item={**data,"id":VIDEO_MINE,"status":"pending","vote_count":0,"media_path":UID+"/zim-2040","created_at":"2026-12-29T10:02:00Z"}
                vid_entries.append(item);return route.fulfill(status=201,json=item,headers=cors)
            challenge=parse_qs(urlparse(url).query).get("challenge_id",[""])[0].removeprefix("eq.")
            return route.fulfill(json=[e for e in vid_entries if e["challenge_id"]==challenge],headers=cors)
        if method=="POST":
            assert route.request.post_data_json=={"voter_id":UID,"challenge_id":"zim-2040","entry_id":VIDEO_B}
            assert not ballots
            ballots.append({"entry_id":VIDEO_B,"challenge_id":"zim-2040"});vid_entries[1]["vote_count"]=1
            return route.fulfill(status=201,body="",headers=cors)
        challenge=parse_qs(urlparse(url).query).get("challenge_id",[""])[0].removeprefix("eq.")
        return route.fulfill(json=[b for b in ballots if b["challenge_id"]==challenge],headers=cors)
    page.route("https://demo.supabase.co/rest/v1/flixio_video_*",data_api)
    video_file=Path(__file__).resolve().parents[1]/"public/videos/city-study.webm"
    def storage_api(route):
        method=route.request.method;url=route.request.url
        if method=="OPTIONS":return route.fulfill(status=204,headers=cors)
        if "/object/sign/" in url and method=="POST":
            assert route.request.headers.get("authorization")=="Bearer "+token
            assert route.request.post_data_json=={"expiresIn":300}
            return route.fulfill(json={"signedURL":"/object/sign/flixio-premiere/mock?token=demo"},headers=cors)
        if method=="GET":return route.fulfill(body=video_file.read_bytes(),content_type="video/webm",headers=cors)
        assert method=="POST" and "/object/flixio-premiere/"+UID+"/zim-2040" in url
        assert route.request.headers.get("authorization")=="Bearer "+token
        uploads.append(url)
        route.fulfill(status=200,json={"Key":"flixio-premiere/"+UID+"/zim-2040"},headers=cors)
    page.route("https://demo.supabase.co/storage/v1/**",storage_api)
    page.get_by_role("button",name="Unfold",exact=True).click()
    page.get_by_role("button",name="Enter Premiere").click()
    expect(page.get_by_role("heading",name="Solar city")).to_be_visible()
    page.get_by_role("button",name="Watch video").first.click()
    expect(page.get_by_label("Solar city video")).to_be_visible()
    page.get_by_role("button",name="Vote for this").last.click()
    page.get_by_role("button",name="Confirm ballot").click()
    expect(page.get_by_text("Current leader: Future nature")).to_be_visible()
    expect(page.get_by_role("button",name="Your vote")).to_be_disabled()
    page.get_by_role("button",name="Create a film").click()
    page.get_by_role("button",name="Make it yourself").click()
    page.get_by_role("textbox",name="Film title").fill("My short film")
    page.get_by_label("Choose video from device").set_input_files(video_file)
    expect(page.get_by_label("Your video preview")).to_be_visible()
    page.get_by_role("checkbox").check()
    page.get_by_role("button",name="Submit for review").click()
    expect(page.get_by_text("Your film · pending")).to_be_visible()
    assert len(ballots)==1 and len(uploads)==1
    page.get_by_role("button",name="The Impossible Shot challenge").click()
    expect(page.get_by_role("heading",name="Waiting for films.")).to_be_visible()
    expect(page.get_by_role("button",name="Your vote")).to_have_count(0)
    page.get_by_role("button",name="Zimbabwe 2040 challenge").click()
    expect(page.get_by_role("button",name="Your vote")).to_be_disabled()
    expect(page.get_by_text("Your film · pending")).to_be_visible()
    page.get_by_role("button",name="Sign out",exact=True).click()
    expect(page.get_by_role("button",name="Sign in",exact=True)).to_be_visible()
    assert not errors,errors
    browser.close()
print("Mocked Auth + staging-feed browser flow passed")
