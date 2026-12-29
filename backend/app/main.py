"""Closed-preview API. Supabase Auth and RLS are the authority; no service key."""
from dataclasses import dataclass
import os
from pathlib import Path
from typing import Annotated, Literal
from uuid import UUID
from urllib.parse import urlparse

import httpx
from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.staticfiles import StaticFiles
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator, StringConstraints

@dataclass(frozen=True)
class Settings:
    url: str
    key: str

def settings() -> Settings:
    url = os.getenv("FLIXIO_SUPABASE_URL", "").rstrip("/")
    key = os.getenv("FLIXIO_SUPABASE_PUBLISHABLE_KEY", "")
    parsed = urlparse(url)
    # This staging adapter only accepts an official hosted project URL.
    if (parsed.scheme != "https" or not parsed.hostname or
        not parsed.hostname.endswith(".supabase.co") or parsed.path or
        parsed.username or parsed.password or parsed.query or parsed.fragment or
        not key.startswith("sb_publishable_")):
        raise HTTPException(503, "Dedicated FLIXIO Supabase staging is not configured")
    return Settings(url, key)

def client():
    return httpx.Client(timeout=12.0, follow_redirects=False, trust_env=False)

bearer = HTTPBearer(auto_error=False)
app = FastAPI(title="FLIXIO Closed Preview API", version="0.1.0", docs_url=None, redoc_url=None, openapi_url=None)

class PostIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    body: str = Field(min_length=0, max_length=2000)
    has_video: bool = Field(default=False, strict=True)
    video_request_id: UUID | None = None
    topic: Literal["Travel", "Music", "Culture", "Design", "Technology"]

    spark_id: Literal["local-lens", "build-zim", "remix-idea"] | None = None
    parent_id: UUID | None = None
    story: list[Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=280)]] | None = Field(default=None, min_length=13, max_length=13)

    @model_validator(mode="after")
    def valid_spark(self):
        if self.has_video != (self.video_request_id is not None):
            raise ValueError("Video posts require a stable draft request ID")
        if not self.body and not self.has_video:
            raise ValueError("Post must contain text or video")
        if self.has_video and (self.spark_id is not None or self.parent_id is not None or self.story is not None):
            raise ValueError("Video attachments are only available for regular posts")
        catalog = {"local-lens": "Culture", "build-zim": "Technology", "remix-idea": "Design"}
        if self.spark_id is not None and self.topic != catalog[self.spark_id]:
            raise ValueError("Spark topic does not match its creative brief")
        if self.parent_id is not None and self.spark_id is None:
            raise ValueError("A continuation needs a Spark")
        if self.story is not None:
            if self.spark_id is not None or self.parent_id is not None or len(self.body) > 80:
                raise ValueError("A drop is independent of Sparks and has a title up to 80 characters")
            if any(len(self.story[i]) > 52 for i in (1,2,4,5,9,10)):
                raise ValueError("Choice labels must fit within 52 characters")
        return self

    @field_validator("body")
    @classmethod
    def non_blank(cls, value):
        value = value.strip()
        return value

@dataclass(frozen=True)
class PreviewUser:
    id: str
    token: str
    config: Settings

def headers(config, token):
    return {"apikey": config.key, "Authorization": f"Bearer {token}"}

def request(config, token, method, path, **kwargs):
    try:
        with client() as c:
            response = c.request(method, config.url + path, headers={**headers(config, token), **kwargs.pop("headers", {})}, **kwargs)
    except httpx.HTTPError:
        raise HTTPException(503, "Preview service temporarily unavailable") from None
    if response.status_code == 401 or (path == "/auth/v1/user" and response.status_code == 403):
        raise HTTPException(401, "Sign-in required")
    if response.status_code in (403, 404):
        raise HTTPException(403, "Access denied")
    if response.status_code >= 400:
        raise HTTPException(502, "Preview service rejected request")
    if response.status_code >= 300:
        raise HTTPException(502, "Unexpected preview service response")
    return response

def current_user(credentials: HTTPAuthorizationCredentials | None = Depends(bearer)):
    if not credentials or len(credentials.credentials) > 8192:
        raise HTTPException(401, "Sign-in required")
    config = settings()
    token = credentials.credentials
    profile = request(config, token, "GET", "/auth/v1/user").json()
    if not profile.get("email_confirmed_at"):
        raise HTTPException(403, "Verified email required")
    try:
        uid = str(UUID(profile["id"]))
    except (KeyError, ValueError, TypeError):
        raise HTTPException(401, "Invalid identity") from None
    members = request(config, token, "GET", "/rest/v1/flixio_preview_members", params={"select":"user_id","user_id":f"eq.{uid}","limit":"1"}).json()
    if not members:
        raise HTTPException(403, "Closed preview access required")
    return PreviewUser(uid, token, config)

@app.middleware("http")
async def private_api_responses(request: Request, call_next):
    response = await call_next(request)
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
        response.headers["Vary"] = "Authorization"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response

@app.get("/api/public-config")
def public_config():
    config = settings()
    # Both values are public-client configuration, never service-role credentials.
    return {"supabase_url":config.url,"publishable_key":config.key,"closed_preview":True}

@app.get("/api/health")
def health():
    try:
        settings()
        configured = True
    except HTTPException:
        configured = False
    return {"status":"ok","environment":"closed-preview","supabase_configured":configured}

@app.get("/api/posts")
def posts(limit: int = Query(30, ge=1, le=50), offset: int = Query(0, ge=0, le=1000), kind: Literal["community", "story"] | None = None, user: PreviewUser = Depends(current_user)):
    params = {"select":"id,author_id,body,topic,created_at,status,spark_id,parent_id,story,video_slot,media_path","order":"created_at.desc,id.desc","limit":str(limit),"offset":str(offset)}
    if kind is not None:
        params["story"] = "not.is.null" if kind == "story" else "is.null"
    return request(user.config, user.token, "GET", "/rest/v1/flixio_posts", params=params).json()

@app.post("/api/posts", status_code=201)
def create_post(post: PostIn, user: PreviewUser = Depends(current_user)):
    # No caller-supplied owner or moderation status. RLS also independently checks it.
    if post.parent_id is not None:
        parent = request(user.config, user.token, "GET", "/rest/v1/flixio_posts",
            params={"select":"id","id":f"eq.{post.parent_id}","spark_id":f"eq.{post.spark_id}",
                    "status":"eq.approved","limit":"1"}).json()
        if not parent:
            raise HTTPException(422, "Choose an approved contribution in the same Spark")
    payload = {"author_id":user.id, **post.model_dump(mode="json", exclude_none=True, exclude={"has_video"})}

    def recover_video():
        # The key is scoped to the authenticated author; callers cannot recover another owner's draft.
        rows = request(user.config, user.token, "GET", "/rest/v1/flixio_posts",
            params={"select":"id,author_id,body,topic,status,created_at,spark_id,parent_id,story,video_slot,media_path",
                    "author_id":f"eq.{user.id}","video_request_id":f"eq.{post.video_request_id}","limit":"1"}).json()
        if not rows:
            return None
        row = rows[0]
        if row.get("body") != post.body or row.get("topic") != post.topic:
            raise HTTPException(409, "That draft is already reserved with a different caption or topic. Resume or discard it in your feed.")
        return row

    if post.has_video:
        prior = recover_video()
        if prior:
            return prior
        existing = request(user.config, user.token, "GET", "/rest/v1/flixio_posts",
            params={"select":"video_slot","author_id":f"eq.{user.id}","video_slot":"not.is.null","limit":"3"}).json()
        used = {row.get("video_slot") for row in existing}
        slot = next((n for n in (1,2,3) if n not in used),None)
        if slot is None:
            # A simultaneous retry might have reserved the last slot since our first lookup.
            prior = recover_video()
            if prior:
                return prior
            raise HTTPException(409, "Three video posts are already reserved. Delete one to free a slot.")
        payload["video_slot"] = slot
    try:
        result = request(user.config, user.token, "POST", "/rest/v1/flixio_posts",
            json=payload, headers={"Prefer":"return=representation"}).json()
    except HTTPException as exc:
        # A failed/ambiguous network response or uniqueness conflict may still have committed.
        if post.has_video and exc.status_code in (409,502,503):
            prior = recover_video()
            if prior:
                return prior
        raise
    if not isinstance(result, list) or len(result) != 1:
        raise HTTPException(502, "Unexpected preview service response")
    return result[0]

@app.delete("/api/posts/{post_id}", status_code=204)
def delete_post(post_id: UUID, user: PreviewUser = Depends(current_user)):
    response = request(user.config, user.token, "DELETE", "/rest/v1/flixio_posts", params={"id":f"eq.{post_id}","author_id":f"eq.{user.id}"}, headers={"Prefer":"return=representation"})
    if not response.json():
        raise HTTPException(404, "Post not found")


# A deployment can serve the built React web bundle from the same origin.
web_dist = Path(__file__).resolve().parents[2] / "apps" / "web" / "dist"
if web_dist.is_dir():
    app.mount("/", StaticFiles(directory=web_dist, html=True), name="web")
