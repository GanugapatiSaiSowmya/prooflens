"""ProofLens API - is this image AI-generated?

Auth options (set as environment variables on your host):
  RAPIDAPI_PROXY_SECRET  requests coming through RapidAPI (they handle keys + billing)
  API_KEYS               comma-separated keys you sell directly, sent as X-API-Key
  FREE_DAILY_LIMIT       anonymous requests per IP per day (default 30, 0 = none)
  REQUIRE_AUTH           "true" to block anonymous use entirely
"""
from __future__ import annotations

import hmac
import os
import time
from collections import defaultdict
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, File, Header, HTTPException, Request, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .detector import MODEL_NAME, Detector, band_for
from .fetcher import FetchError, fetch_image
from .metadata import scan_bytes

MODEL_PATH = os.getenv("MODEL_PATH", "/app/model/model.onnx")
MAX_UPLOAD = 10 * 1024 * 1024
API_KEYS = {k.strip() for k in os.getenv("API_KEYS", "").split(",") if k.strip()}
RAPID_SECRET = os.getenv("RAPIDAPI_PROXY_SECRET", "")
FREE_DAILY_LIMIT = int(os.getenv("FREE_DAILY_LIMIT", "30"))
REQUIRE_AUTH = os.getenv("REQUIRE_AUTH", "false").lower() == "true"
ORIGINS = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "*").split(",") if o.strip()]
DISCLAIMER = "Statistical estimate, not proof. Do not use as the sole basis for decisions about people."

state: dict = {}


@asynccontextmanager
async def lifespan(app: FastAPI):
    state["detector"] = Detector(MODEL_PATH)
    yield


app = FastAPI(title="ProofLens API", version="1.0.0", lifespan=lifespan,
              description="Detect whether an image is AI-generated. " + DISCLAIMER)
app.add_middleware(CORSMiddleware, allow_origins=ORIGINS, allow_methods=["GET", "POST"], allow_headers=["*"])

# ---------- auth + free-tier limits ----------
_usage: dict[tuple[str, str], int] = defaultdict(int)


def client_ip(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for")
    return fwd.split(",")[0].strip() if fwd else (request.client.host if request.client else "unknown")


def authorize(request: Request,
              x_api_key: str | None = Header(default=None),
              x_rapidapi_proxy_secret: str | None = Header(default=None)) -> str:
    if RAPID_SECRET and x_rapidapi_proxy_secret and hmac.compare_digest(x_rapidapi_proxy_secret, RAPID_SECRET):
        return "rapidapi"
    if x_api_key:
        if any(hmac.compare_digest(x_api_key, k) for k in API_KEYS):
            return "key"
        raise HTTPException(401, "Invalid API key")
    if REQUIRE_AUTH:
        raise HTTPException(401, "API key required")
    day = time.strftime("%Y-%m-%d", time.gmtime())
    if len(_usage) > 50_000:
        _usage.clear()
    bucket = (day, client_ip(request))
    if FREE_DAILY_LIMIT and _usage[bucket] >= FREE_DAILY_LIMIT:
        raise HTTPException(429, f"Free limit of {FREE_DAILY_LIMIT} checks/day reached. Get an API key for more.")
    _usage[bucket] += 1
    return "free"


# ---------- core ----------
async def analyze(data: bytes) -> dict:
    try:
        img = await run_in_threadpool(Detector.decode, data)
    except Exception:
        raise HTTPException(415, "Couldn't read that as an image (JPG, PNG, WebP, GIF, BMP supported)")
    p = await run_in_threadpool(state["detector"].predict, img)
    meta = scan_bytes(data)
    key, label = band_for(p)
    if any(m["strength"] == "strong" for m in meta["ai_markers"]):
        key, label = "ai_metadata", "AI-generated (stated in file metadata)"
    return {
        "ai_probability": round(p, 4),
        "verdict": key,
        "label": label,
        "metadata": meta,
        "image": {"width": img.width, "height": img.height},
        "model": MODEL_NAME,
        "disclaimer": DISCLAIMER,
    }


class UrlIn(BaseModel):
    url: str = Field(..., max_length=2048, examples=["https://example.com/photo.jpg"])


@app.get("/")
def root():
    return {"name": "ProofLens API", "docs": "/docs", "endpoints": ["POST /v1/detect", "POST /v1/detect-url"]}


@app.get("/health")
def health():
    return {"ok": "detector" in state}


@app.post("/v1/detect", summary="Check an uploaded image")
async def detect(image: UploadFile = File(..., description="Image file, max 10 MB"), _tier: str = Depends(authorize)):
    data = await image.read(MAX_UPLOAD + 1)
    if len(data) > MAX_UPLOAD:
        raise HTTPException(413, "Image is larger than 10 MB")
    return await analyze(data)


@app.post("/v1/detect-url", summary="Check an image by its public URL")
async def detect_url(body: UrlIn, _tier: str = Depends(authorize)):
    try:
        data = await fetch_image(body.url)
    except FetchError as e:
        raise HTTPException(400, str(e))
    except Exception:
        raise HTTPException(502, "Couldn't download that image")
    return await analyze(data)
