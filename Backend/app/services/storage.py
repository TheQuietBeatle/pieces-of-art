"""Where uploaded photos go.

- BLOB_READ_WRITE_TOKEN set (the live site on Vercel): Vercel Blob. Returns a public https URL.
  Vercel's servers can't keep files, so this is the only way uploads work on the live site.
- Not set (running on your own PC): Backend/images/<folder>/, served at /api/images/<folder>/<name>.
"""
import re

import httpx
from fastapi import HTTPException

from app.core.config import IMAGES_DIR, settings

BLOB_API = "https://vercel.com/api/blob/"
BLOB_API_VERSION = "11"
CONTENT_TYPES = {".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".heic": "image/heic"}
# Public URL of a file in a Vercel Blob store, e.g. https://abc123.public.blob.vercel-storage.com/uploads/x.jpg
BLOB_URL_RE = r"https://[a-z0-9]+\.public\.blob\.vercel-storage\.com/"


def is_blob_url(url: str) -> bool:
    return bool(re.match(BLOB_URL_RE, url or ""))


async def save_image(folder: str, name: str, data: bytes) -> str:
    """Save a photo and return the URL to store in the database."""
    ext = name[name.rfind("."):].lower()
    if settings.BLOB_READ_WRITE_TOKEN:
        try:
            async with httpx.AsyncClient(timeout=60) as client:
                r = await client.put(
                    BLOB_API,
                    params={"pathname": f"{folder}/{name}"},
                    content=data,
                    headers={
                        "authorization": f"Bearer {settings.BLOB_READ_WRITE_TOKEN}",
                        "x-api-version": BLOB_API_VERSION,
                        "x-content-type": CONTENT_TYPES.get(ext, "application/octet-stream"),
                        "x-add-random-suffix": "0",  # names are already unique
                        "x-cache-control-max-age": "31536000",
                    },
                )
        except httpx.HTTPError:
            raise HTTPException(502, "Couldn't reach the photo storage. Please try again.")
        if r.status_code >= 300:
            raise HTTPException(502, f"Photo storage refused the upload ({r.status_code}). Check BLOB_READ_WRITE_TOKEN.")
        return r.json()["url"]
    target = IMAGES_DIR / folder
    target.mkdir(parents=True, exist_ok=True)
    (target / name).write_bytes(data)
    return f"/api/images/{folder}/{name}"
