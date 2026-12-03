"""Site lock: while locked, the shop API only answers visitors who entered the lock password."""
import time
from typing import Optional

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from app.core.security import create_token, password_matches, verify_token
from app.services.pricing import get_settings

router = APIRouter(prefix="/api/site", tags=["site"])

VISITOR_HOURS = 24 * 7
OPEN_PATHS = ("/api/site", "/api/admin", "/api/health", "/api/images", "/docs", "/openapi.json", "/redoc")
_cache = {"at": 0.0, "locked": False}


class SiteOut(BaseModel):
    locked: bool
    message: Optional[str] = None
    whatsapp_number: Optional[str] = None
    instagram: Optional[str] = None
    instapay_handle: Optional[str] = None
    payment_methods: list = ["cod", "instapay"]
    shipping_note: Optional[str] = None


@router.get("", response_model=SiteOut)
async def site_info():
    s = await get_settings()
    return SiteOut(locked=s.locked, message=s.lock_message if s.locked else None,
                   whatsapp_number=s.whatsapp_number, instagram=s.instagram,
                   instapay_handle=s.instapay_handle, payment_methods=s.payment_methods,
                   shipping_note=None if s.shipping_egp is not None else "Shipping depends on your location; we confirm it on WhatsApp.")


class UnlockIn(BaseModel):
    password: str


@router.post("/unlock")
async def unlock(body: UnlockIn):
    s = await get_settings()
    if not s.locked:
        return {"token": None, "locked": False}
    if not s.lock_password_hash or not password_matches(body.password, s.lock_password_hash):
        raise HTTPException(401, "Wrong password")
    return {"token": create_token("visitor", hours=VISITOR_HOURS), "locked": True}


def forget_lock_cache():
    _cache["at"] = 0


async def is_locked() -> bool:
    if time.time() - _cache["at"] > 10:
        _cache["locked"] = (await get_settings()).locked
        _cache["at"] = time.time()
    return _cache["locked"]


def _token_ok(token: Optional[str]) -> bool:
    if not token:
        return False
    try:
        return verify_token(token).get("sub") in ("visitor", "admin")
    except HTTPException:
        return False


async def site_lock_middleware(request: Request, call_next):
    path = request.url.path
    if request.method != "OPTIONS" and path.startswith("/api") and not path.startswith(OPEN_PATHS):
        if await is_locked():
            auth = request.headers.get("authorization", "")
            bearer = auth[7:] if auth.lower().startswith("bearer ") else None
            if not (_token_ok(request.headers.get("x-site-token")) or _token_ok(bearer)):
                return JSONResponse({"detail": "Site is locked", "locked": True}, status_code=423)
    return await call_next(request)
