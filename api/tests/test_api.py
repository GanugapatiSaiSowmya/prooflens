import os
from pathlib import Path

import pytest

DATA = Path(os.environ.get("TESTDATA", "/home/claude/testdata"))
os.environ.setdefault("MODEL_PATH", str(DATA / "dummy.onnx"))
os.environ["API_KEYS"] = "secret-key"
os.environ["RAPIDAPI_PROXY_SECRET"] = "rapid-secret"
os.environ["FREE_DAILY_LIMIT"] = "3"

from fastapi.testclient import TestClient  # noqa: E402

from app import main  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(main.app) as c:
        yield c


def test_health(client):
    assert client.get("/health").json() == {"ok": True}


def test_detect_upload(client):
    r = client.post("/v1/detect", files={"image": ("p.jpg", (DATA / "photo.jpg").read_bytes(), "image/jpeg")},
                    headers={"X-API-Key": "secret-key"})
    assert r.status_code == 200, r.text
    j = r.json()
    assert 0 <= j["ai_probability"] <= 1
    assert j["verdict"] in {"likely_ai", "possibly_ai", "inconclusive", "likely_real"}
    assert j["image"] == {"width": 800, "height": 600}
    print("photo.jpg p =", j["ai_probability"])


def test_metadata_marker(client):
    r = client.post("/v1/detect", files={"image": ("sd.png", (DATA / "sd.png").read_bytes(), "image/png")},
                    headers={"X-RapidAPI-Proxy-Secret": "rapid-secret"})
    j = r.json()
    assert j["verdict"] == "ai_metadata"
    assert any("Stable Diffusion" in m["name"] for m in j["metadata"]["ai_markers"])


def test_bad_key_and_not_image(client):
    assert client.post("/v1/detect", files={"image": ("x.jpg", b"x", "image/jpeg")},
                       headers={"X-API-Key": "nope"}).status_code == 401
    assert client.post("/v1/detect", files={"image": ("x.txt", b"hello", "text/plain")},
                       headers={"X-API-Key": "secret-key"}).status_code == 415


def test_ssrf_blocked(client):
    for url in ["http://127.0.0.1/x.png", "http://169.254.169.254/latest/meta-data", "file:///etc/passwd",
                "http://localhost:8000/health", "http://[::1]/a.png", "http://10.0.0.5/a.jpg"]:
        r = client.post("/v1/detect-url", json={"url": url}, headers={"X-API-Key": "secret-key"})
        assert r.status_code == 400, (url, r.text)


def test_free_limit(client):
    img = (DATA / "photo.jpg").read_bytes()
    codes = [client.post("/v1/detect", files={"image": ("p.jpg", img, "image/jpeg")}).status_code for _ in range(4)]
    assert codes == [200, 200, 200, 429]
