import unittest
from unittest.mock import patch
import httpx
from fastapi.testclient import TestClient
from app import main

UID = "00000000-0000-4000-8000-000000000001"
POST = "00000000-0000-4000-8000-000000000002"
DRAFT = "00000000-0000-4000-8000-000000000009"
DRAFT2 = "00000000-0000-4000-8000-000000000010"

class ApiTests(unittest.TestCase):
    def setUp(self):
        self.api = TestClient(main.app)
        self.config = patch.dict("os.environ", {"FLIXIO_SUPABASE_URL":"https://test.supabase.co","FLIXIO_SUPABASE_PUBLISHABLE_KEY":"sb_publishable_dummy"})
        self.config.start()
        self.addCleanup(self.config.stop)
        self.member=True
        self.approved_parent=False
        self.verified=True
        self.video_slots=[]
        self.video_rows={}
        self.lose_video_response=False
        self.requests=[]
        def mock(req):
            import json
            self.requests.append(req)
            assert req.headers["apikey"]=="sb_publishable_dummy"
            assert req.headers["authorization"]=="Bearer fake"
            if req.url.path=="/auth/v1/user":
                return httpx.Response(200,json={"id":UID,"email_confirmed_at":"2026-12-01" if self.verified else None})
            if req.url.path.endswith("flixio_preview_members"):
                return httpx.Response(200,json=[{"user_id":UID}] if self.member else [])
            if req.method=="GET" and req.url.params.get("status")=="eq.approved":
                return httpx.Response(200,json=[{"id":POST}] if self.approved_parent else [])
            if req.method=="GET" and req.url.params.get("video_request_id"):
                assert req.url.params.get("author_id")=="eq."+UID
                prior=self.video_rows.get(req.url.params["video_request_id"][3:])
                return httpx.Response(200,json=[prior] if prior else [])
            if req.method=="GET" and req.url.params.get("video_slot")=="not.is.null":
                return httpx.Response(200,json=[{"video_slot":n} for n in self.video_slots])
            if req.method=="POST":
                body=json.loads(req.content)
                assert body["author_id"]==UID
                assert "status" not in body
                row={"id":POST,"status":"pending",**body}
                if "video_request_id" in body:
                    row["media_path"]=UID+"/"+POST
                    self.video_rows[body["video_request_id"]]=row
                    if self.lose_video_response:
                        self.lose_video_response=False
                        raise httpx.ReadError("response lost after insert",request=req)
                return httpx.Response(201,json=[row])
            if req.method=="DELETE":
                assert req.url.params["author_id"]=="eq."+UID
                return httpx.Response(200,json=[])
            return httpx.Response(200,json=[])
        self.mock=patch.object(main,"client",side_effect=lambda: httpx.Client(transport=httpx.MockTransport(mock)))
        self.mock.start()
        self.addCleanup(self.mock.stop)
        self.auth={"Authorization":"Bearer fake"}

    def test_health(self):
        self.assertTrue(self.api.get("/api/health").json()["supabase_configured"])
        with patch.dict("os.environ",{"FLIXIO_SUPABASE_URL":"","FLIXIO_SUPABASE_PUBLISHABLE_KEY":""}):
            self.assertFalse(self.api.get("/api/health").json()["supabase_configured"])
            self.assertEqual(self.api.get("/api/posts",headers=self.auth).status_code,503)

    def test_public_config_exposes_no_privileged_key(self):
        r=self.api.get("/api/public-config")
        self.assertEqual(r.status_code,200)
        self.assertEqual(r.json(),{"supabase_url":"https://test.supabase.co","publishable_key":"sb_publishable_dummy","closed_preview":True})
        self.assertEqual(r.headers["cache-control"],"no-store")
        with patch.dict("os.environ",{"FLIXIO_SUPABASE_PUBLISHABLE_KEY":"sb_secret_dummy"}):
            self.assertEqual(self.api.get("/api/public-config").status_code,503)

    def test_missing_token(self):
        self.assertEqual(self.api.get("/api/posts").status_code,401)

    def test_no_unverified_members(self):
        self.verified=False
        self.assertEqual(self.api.get("/api/posts",headers=self.auth).status_code,403)

    def test_preview_membership(self):
        self.member=False
        self.assertEqual(self.api.get("/api/posts",headers=self.auth).status_code,403)

    def test_post_creation(self):
        response=self.api.post("/api/posts",headers=self.auth,json={"body":"  hello  ","topic":"Culture"})
        self.assertEqual(response.status_code,201)
        self.assertEqual(response.json()["body"],"hello")
        self.assertEqual(response.json()["status"],"pending")
        self.assertNotIn("video_slot",response.json())

    def test_video_post_allocates_slot_and_allows_empty_caption(self):
        self.video_slots=[1,3]
        r=self.api.post("/api/posts",headers=self.auth,json={"body":"  ","topic":"Culture","has_video":True,"video_request_id":DRAFT})
        self.assertEqual(r.status_code,201)
        self.assertEqual(r.json()["video_slot"],2)
        self.assertEqual(r.json()["body"],"")
        self.assertNotIn("has_video",r.json())
        self.video_slots=[1,2,3]
        self.assertEqual(self.api.post("/api/posts",headers=self.auth,json={"body":"","topic":"Culture","has_video":True,"video_request_id":DRAFT2}).status_code,409)

    def test_video_rejects_client_path_slot_and_mixed_post_types(self):
        for extra in [{"video_slot":1},{"media_path":"other/path"},{"has_video":"true"},{"has_video":True,"video_request_id":DRAFT,"spark_id":"local-lens"},{"has_video":True,"video_request_id":DRAFT,"story":["beat"]*13},{"has_video":True},{"video_request_id":DRAFT}]:
            self.assertEqual(self.api.post("/api/posts",headers=self.auth,json={"body":"text","topic":"Culture",**extra}).status_code,422)

    def test_lost_video_reservation_response_is_recovered_without_duplicate(self):
        self.lose_video_response=True
        payload={"body":"","topic":"Culture","has_video":True,"video_request_id":DRAFT}
        first=self.api.post("/api/posts",headers=self.auth,json=payload)
        self.assertEqual(first.status_code,201)
        self.video_slots=[1,2,3]
        second=self.api.post("/api/posts",headers=self.auth,json=payload)
        self.assertEqual(second.status_code,201)
        self.assertEqual(first.json(),second.json())
        self.assertEqual(len([r for r in self.requests if r.method=="POST"]),1)
        self.assertEqual(self.api.post("/api/posts",headers=self.auth,json={**payload,"body":"new caption"}).status_code,409)
        self.assertEqual(len([r for r in self.requests if r.method=="POST"]),1)

    def test_spoofed_author_or_status(self):
        for field in ("author_id","status"):
            self.assertEqual(self.api.post("/api/posts",headers=self.auth,json={"body":"text","topic":"Culture",field:"fake"}).status_code,422)

    def test_invalid_body(self):
        self.assertEqual(self.api.post("/api/posts",headers=self.auth,json={"body":" ","topic":"Culture"}).status_code,422)

    def test_spark_creation(self):
        r=self.api.post("/api/posts",headers=self.auth,json={"body":"An idea","topic":"Culture","spark_id":"local-lens"})
        self.assertEqual(r.status_code,201)
        self.assertEqual(r.json()["spark_id"],"local-lens")
        self.assertEqual(r.json()["status"],"pending")

    def test_spark_validation(self):
        for data in [{"spark_id":"unknown"},{"spark_id":"build-zim"},{"parent_id":POST}]:
            self.assertEqual(self.api.post("/api/posts",headers=self.auth,json={"body":"Invalid","topic":"Culture",**data}).status_code,422)
        data={"body":"Continuation","topic":"Culture","spark_id":"local-lens","parent_id":POST}
        self.assertEqual(self.api.post("/api/posts",headers=self.auth,json=data).status_code,422)
        self.approved_parent=True
        result=self.api.post("/api/posts",headers=self.auth,json=data)
        self.assertEqual(result.status_code,201)
        self.assertEqual(result.json()["parent_id"],POST)

    def test_story_create_and_filter(self):
        beats = ["Beat " + str(i) for i in range(13)]
        r = self.api.post("/api/posts",headers=self.auth,json={"body":"New drop","topic":"Culture","story":beats})
        self.assertEqual(r.status_code,201)
        self.assertEqual(r.json()["story"],beats)
        self.assertEqual(r.json()["status"],"pending")
        self.api.get("/api/posts?kind=story",headers=self.auth)
        self.assertEqual(self.requests[-1].url.params["story"],"not.is.null")
        self.api.get("/api/posts?kind=community",headers=self.auth)
        self.assertEqual(self.requests[-1].url.params["story"],"is.null")
        self.member=False
        self.assertEqual(self.api.get("/api/posts?kind=story",headers=self.auth).status_code,403)

    def test_story_validation(self):
        beats = ["Beat " + str(i) for i in range(13)]
        invalid = [
            {"story":beats[:12]}, {"story":[""]*13},
            {"story":["a","x"*53]+beats[2:]},
            {"story":beats,"spark_id":"local-lens"},
            {"story":beats,"body":"a"*81},
        ]
        for data in invalid:
            self.assertEqual(self.api.post("/api/posts",headers=self.auth,json={"body":"Drop","topic":"Culture",**data}).status_code,422)

    def test_limit(self):
        self.assertEqual(self.api.get("/api/posts?limit=1000",headers=self.auth).status_code,422)
        self.assertEqual(self.api.get("/api/posts?limit=10",headers=self.auth).status_code,200)

    def test_delete_missing_or_other_owner(self):
        self.assertEqual(self.api.delete(f"/api/posts/{POST}",headers=self.auth).status_code,404)

    def test_reject_secret_key(self):
        with patch.dict("os.environ",{"FLIXIO_SUPABASE_PUBLISHABLE_KEY":"sb_secret_dummy"}):
            self.assertEqual(self.api.get("/api/posts",headers=self.auth).status_code,503)
