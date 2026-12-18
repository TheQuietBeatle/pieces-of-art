"""Admin: promo codes, offers, shop settings (site lock, shipping, alerts)."""
import secrets
import re
from datetime import datetime, timezone
from typing import List, Literal, Optional

from beanie import PydanticObjectId
from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field

from app.core.security import hash_password, require_admin
from app.models import Offer, PromoCode, SiteSettings
from app.routes.site import forget_lock_cache
from app.services.inventory import collection
from app.services.notify import notify_owner
from app.services.pricing import get_settings

router = APIRouter(prefix="/api/admin", tags=["admin"], dependencies=[Depends(require_admin)])
Scope = Literal["all", "category", "products"]


async def _get(model, doc_id: str, what: str):
    try:
        doc = await model.get(PydanticObjectId(doc_id))
    except Exception:
        doc = None
    if not doc:
        raise HTTPException(404, f"{what} not found")
    return doc


def _apply(doc, changes: dict):
    for k, v in changes.items():
        setattr(doc, k, v)


# ---------- promo codes ----------
class PromoIn(BaseModel):
    code: str
    kind: Literal["percent", "fixed"] = "percent"
    value: float = Field(gt=0)
    value_usd: Optional[float] = None
    min_subtotal: float = 0
    min_subtotal_usd: float = 0
    max_uses: Optional[int] = None
    scope: Scope = "all"
    categories: List[str] = []
    product_ids: List[str] = []
    starts_at: Optional[datetime] = None
    expires_at: Optional[datetime] = None
    active: bool = True
    note: Optional[str] = None


class PromoPatch(BaseModel):
    code: Optional[str] = None
    kind: Optional[Literal["percent", "fixed"]] = None
    value: Optional[float] = Field(None, gt=0)
    value_usd: Optional[float] = None
    min_subtotal: Optional[float] = None
    min_subtotal_usd: Optional[float] = None
    max_uses: Optional[int] = None
    scope: Optional[Scope] = None
    categories: Optional[List[str]] = None
    product_ids: Optional[List[str]] = None
    starts_at: Optional[datetime] = None
    expires_at: Optional[datetime] = None
    active: Optional[bool] = None
    note: Optional[str] = None


class PromoOut(PromoIn):
    id: str
    used_count: int
    created_at: datetime


def promo_out(p: PromoCode) -> PromoOut:
    return PromoOut(id=str(p.id), **p.model_dump(exclude={"id", "revision_id"}))


def _check_promo(code: str, kind: str, value: float):
    if not code.strip():
        raise HTTPException(400, "Code can't be empty")
    if kind == "percent" and value > 100:
        raise HTTPException(400, "Percent can't be more than 100")


@router.get("/promos", response_model=List[PromoOut])
async def list_promos():
    return [promo_out(p) for p in await PromoCode.find_all().sort("-created_at").to_list()]


@router.post("/promos", response_model=PromoOut, status_code=201)
async def create_promo(body: PromoIn):
    data = body.model_dump()
    data["code"] = data["code"].strip().upper()
    _check_promo(data["code"], data["kind"], data["value"])
    if await PromoCode.find_one(PromoCode.code == data["code"]):
        raise HTTPException(409, "That code already exists")
    p = PromoCode(**data)
    await p.insert()
    return promo_out(p)


# Letters and digits that can't be mixed up when read aloud or typed (no 0/O, 1/I/L).
CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"


class PromoGenerate(BaseModel):
    """Make `count` random codes that share one set of discount settings."""

    count: int = Field(1, ge=1, le=500)
    prefix: str = Field("", max_length=12)  # e.g. "EID" -> EID-7KQ4MX
    length: int = Field(6, ge=4, le=12)  # random part only
    kind: Literal["percent", "fixed"] = "percent"
    value: float = Field(gt=0)
    value_usd: Optional[float] = None
    min_subtotal: float = 0
    min_subtotal_usd: float = 0
    max_uses: Optional[int] = None
    scope: Scope = "all"
    categories: List[str] = []
    product_ids: List[str] = []
    starts_at: Optional[datetime] = None
    expires_at: Optional[datetime] = None
    active: bool = True
    note: Optional[str] = None


def _random_code(prefix: str, length: int) -> str:
    body = "".join(secrets.choice(CODE_ALPHABET) for _ in range(length))
    return f"{prefix}-{body}" if prefix else body


@router.post("/promos/generate", response_model=List[PromoOut], status_code=201)
async def generate_promos(body: PromoGenerate):
    data = body.model_dump()
    count, length = data.pop("count"), data.pop("length")
    prefix = re.sub(r"[^A-Z0-9]", "", data.pop("prefix").upper())
    _check_promo("X", data["kind"], data["value"])

    codes: set = set()
    for _ in range(20):  # a few rounds is plenty; collisions are very rare
        while len(codes) < count:
            codes.add(_random_code(prefix, length))
        taken = await PromoCode.find({"code": {"$in": list(codes)}}).to_list()
        codes -= {p.code for p in taken}
        if len(codes) == count:
            break
    if len(codes) < count:
        raise HTTPException(409, "Couldn't find enough free codes. Try a longer code length.")

    docs = [PromoCode(code=c, **data) for c in sorted(codes)]
    res = await PromoCode.insert_many(docs)
    for d, new_id in zip(docs, res.inserted_ids):
        d.id = new_id
    return [promo_out(p) for p in docs]


@router.patch("/promos/{promo_id}", response_model=PromoOut)
async def update_promo(promo_id: str, body: PromoPatch):
    p = await _get(PromoCode, promo_id, "Promo code")
    changes = body.model_dump(exclude_unset=True)
    if "code" in changes:
        changes["code"] = (changes["code"] or "").strip().upper()
        other = await PromoCode.find_one(PromoCode.code == changes["code"])
        if other and other.id != p.id:
            raise HTTPException(409, "That code already exists")
    _apply(p, {k: v for k, v in changes.items() if v is not None or k in
               {"value_usd", "max_uses", "starts_at", "expires_at", "note"}})
    _check_promo(p.code, p.kind, p.value)
    # everything except used_count: a checkout may have just counted a use, and a full save would undo it
    await collection(PromoCode).update_one(
        {"_id": p.id}, {"$set": p.model_dump(by_alias=True, exclude={"id", "revision_id", "used_count"})})
    return promo_out(await _get(PromoCode, promo_id, "Promo code"))


@router.delete("/promos/{promo_id}", status_code=204)
async def delete_promo(promo_id: str):
    await (await _get(PromoCode, promo_id, "Promo code")).delete()
    return Response(status_code=204)


# ---------- offers ----------
class OfferIn(BaseModel):
    name: str
    name_ar: Optional[str] = None
    kind: Literal["buy_x_get_y", "percent_off"] = "buy_x_get_y"
    buy_qty: int = Field(2, ge=1)
    free_qty: int = Field(1, ge=1)
    percent: float = Field(0, ge=0, le=100)
    scope: Scope = "all"
    categories: List[str] = []
    product_ids: List[str] = []
    exclude_categories: List[str] = []
    exclude_product_ids: List[str] = []
    starts_at: Optional[datetime] = None
    ends_at: Optional[datetime] = None
    active: bool = True
    priority: int = 0
    badge: Optional[str] = None


class OfferPatch(BaseModel):
    name: Optional[str] = None
    name_ar: Optional[str] = None
    kind: Optional[Literal["buy_x_get_y", "percent_off"]] = None
    buy_qty: Optional[int] = Field(None, ge=1)
    free_qty: Optional[int] = Field(None, ge=1)
    percent: Optional[float] = Field(None, ge=0, le=100)
    scope: Optional[Scope] = None
    categories: Optional[List[str]] = None
    product_ids: Optional[List[str]] = None
    exclude_categories: Optional[List[str]] = None
    exclude_product_ids: Optional[List[str]] = None
    starts_at: Optional[datetime] = None
    ends_at: Optional[datetime] = None
    active: Optional[bool] = None
    priority: Optional[int] = None
    badge: Optional[str] = None


class OfferAdminOut(OfferIn):
    id: str
    created_at: datetime


def offer_out(o: Offer) -> OfferAdminOut:
    return OfferAdminOut(id=str(o.id), **o.model_dump(exclude={"id", "revision_id"}))


@router.get("/offers", response_model=List[OfferAdminOut])
async def list_offers():
    return [offer_out(o) for o in await Offer.find_all().sort("-created_at").to_list()]


@router.post("/offers", response_model=OfferAdminOut, status_code=201)
async def create_offer(body: OfferIn):
    o = Offer(**body.model_dump())
    await o.insert()
    return offer_out(o)


@router.patch("/offers/{offer_id}", response_model=OfferAdminOut)
async def update_offer(offer_id: str, body: OfferPatch):
    o = await _get(Offer, offer_id, "Offer")
    changes = body.model_dump(exclude_unset=True)
    _apply(o, {k: v for k, v in changes.items() if v is not None or k in
               {"name_ar", "starts_at", "ends_at", "badge"}})
    await o.save()
    return offer_out(o)


@router.delete("/offers/{offer_id}", status_code=204)
async def delete_offer(offer_id: str):
    await (await _get(Offer, offer_id, "Offer")).delete()
    return Response(status_code=204)


# ---------- settings ----------
class SettingsOut(BaseModel):
    locked: bool
    has_lock_password: bool
    lock_message: Optional[str] = None
    shipping_egp: Optional[float] = None
    shipping_usd: Optional[float] = None
    free_shipping_over_egp: Optional[float] = None
    free_shipping_over_usd: Optional[float] = None
    whatsapp_number: Optional[str] = None
    instagram: Optional[str] = None
    instapay_handle: Optional[str] = None
    payment_methods: List[str] = []
    notify_email: Optional[str] = None
    notify_whatsapp: Optional[str] = None
    email_alerts_ready: bool
    whatsapp_alerts_ready: bool


class SettingsPatch(BaseModel):
    locked: Optional[bool] = None
    lock_password: Optional[str] = None  # write-only; never returned
    lock_message: Optional[str] = None
    shipping_egp: Optional[float] = Field(None, ge=0)
    shipping_usd: Optional[float] = Field(None, ge=0)
    free_shipping_over_egp: Optional[float] = None
    free_shipping_over_usd: Optional[float] = None
    whatsapp_number: Optional[str] = None
    instagram: Optional[str] = None
    instapay_handle: Optional[str] = None
    payment_methods: Optional[List[Literal["cod", "instapay"]]] = None
    notify_email: Optional[str] = None
    notify_whatsapp: Optional[str] = None


def settings_out(s: SiteSettings) -> SettingsOut:
    from app.core.config import settings as env

    return SettingsOut(
        has_lock_password=bool(s.lock_password_hash),
        email_alerts_ready=bool(env.RESEND_API_KEY and s.notify_email),
        whatsapp_alerts_ready=bool(env.CALLMEBOT_API_KEY and s.notify_whatsapp),
        **s.model_dump(exclude={"id", "revision_id", "key", "lock_password_hash", "updated_at"}),
    )


@router.get("/settings", response_model=SettingsOut)
async def get_shop_settings():
    return settings_out(await get_settings())


@router.patch("/settings", response_model=SettingsOut)
async def update_shop_settings(body: SettingsPatch):
    s = await get_settings()
    changes = body.model_dump(exclude_unset=True)
    pw = changes.pop("lock_password", None)
    if pw:
        s.lock_password_hash = hash_password(pw)
    if changes.get("locked") and not s.lock_password_hash:
        raise HTTPException(400, "Set a lock password first")
    for k, v in changes.items():
        if k in {"locked", "payment_methods"} and v is None:
            continue
        setattr(s, k, v)
    s.updated_at = datetime.now(timezone.utc)
    await s.save()
    forget_lock_cache()
    return settings_out(s)


@router.post("/notify/test")
async def test_alert():
    """Sends a test alert on every channel that is set up, and says what happened."""
    results = await notify_owner("Test alert from Pieces of Art", "This is a test. New orders will look like this.")
    return {"results": results or ["no alert channel set up (add notify_email / notify_whatsapp in settings)"]}
