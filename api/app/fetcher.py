"""Download an image from a user-supplied URL without letting anyone probe our internal network (SSRF)."""
import ipaddress
import socket
from urllib.parse import urljoin, urlparse

import httpx

MAX_BYTES = 10 * 1024 * 1024
MAX_REDIRECTS = 3
TIMEOUT = httpx.Timeout(10.0, connect=5.0)


class FetchError(Exception):
    pass


def _check_public(url: str) -> None:
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        raise FetchError("Only http(s) image links are supported")
    try:
        infos = socket.getaddrinfo(parsed.hostname, parsed.port or (443 if parsed.scheme == "https" else 80))
    except socket.gaierror:
        raise FetchError("Couldn't resolve that host")
    for info in infos:
        ip = ipaddress.ip_address(info[4][0])
        if not ip.is_global or ip.is_multicast:
            raise FetchError("That address isn't allowed")


async def fetch_image(url: str) -> bytes:
    async with httpx.AsyncClient(timeout=TIMEOUT, follow_redirects=False,
                                 headers={"User-Agent": "ProofLensBot/1.0 (+AI image check)"}) as client:
        for _ in range(MAX_REDIRECTS + 1):
            _check_public(url)
            async with client.stream("GET", url) as r:
                if r.is_redirect:
                    url = urljoin(url, r.headers.get("location", ""))
                    continue
                if r.status_code != 200:
                    raise FetchError(f"The image link returned HTTP {r.status_code}")
                ctype = r.headers.get("content-type", "")
                if ctype and not ctype.startswith(("image/", "application/octet-stream", "binary/")):
                    raise FetchError("That link isn't an image")
                buf = bytearray()
                async for chunk in r.aiter_bytes():
                    buf += chunk
                    if len(buf) > MAX_BYTES:
                        raise FetchError("Image is larger than 10 MB")
                return bytes(buf)
        raise FetchError("Too many redirects")
