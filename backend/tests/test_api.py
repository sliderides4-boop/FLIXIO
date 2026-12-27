import unittest
from unittest.mock import patch
import httpx
from fastapi.testclient import TestClient
from app import main

UID = "00000000-0000-4000-8000-000000000001"
POST = "00000000-0000-4000-8000-000000000002"

class ApiTests(unittest.TestCase):
    def setUp(self):
        self.api = TestClient(main.app)
        self.config = patch.dict("os.environ", {"FLIXIO_SUPABASE_URL":"https://test.supabase.co","FLIXIO_SUPABASE_PUBLISHABLE_KEY":"sb_publishable_dummy"})
        self.config.start()
        self.addCleanup(self.config.stop)
        self.member=True
        self.verified=True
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
            if req.method=="POST":
                body=json.loads(req.content)
                assert body["author_id"]==UID
                assert "status" not in body
                return httpx.Response(201,json=[{"id":POST,"status":"pending",**body}])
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

    def test_spoofed_author_or_status(self):
        for field in ("author_id","status"):
            self.assertEqual(self.api.post("/api/posts",headers=self.auth,json={"body":"text","topic":"Culture",field:"fake"}).status_code,422)

    def test_invalid_body(self):
        self.assertEqual(self.api.post("/api/posts",headers=self.auth,json={"body":" ","topic":"Culture"}).status_code,422)

    def test_limit(self):
        self.assertEqual(self.api.get("/api/posts?limit=1000",headers=self.auth).status_code,422)
        self.assertEqual(self.api.get("/api/posts?limit=10",headers=self.auth).status_code,200)

    def test_delete_missing_or_other_owner(self):
        self.assertEqual(self.api.delete(f"/api/posts/{POST}",headers=self.auth).status_code,404)

    def test_reject_secret_key(self):
        with patch.dict("os.environ",{"FLIXIO_SUPABASE_PUBLISHABLE_KEY":"sb_secret_dummy"}):
            self.assertEqual(self.api.get("/api/posts",headers=self.auth).status_code,503)
