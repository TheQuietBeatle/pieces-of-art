"""Shop side: cart pricing, checkout, customer photo upload, active offers."""
import asyncio
import uuid
from typing import List, Literal, Optional

from beanie import PydanticObjectId
from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel, Field

from app.core.config import IMAGES_DIR, settings
from app.core.rate_limit import RateLimiter
from app.models import Counter, Customer, Order, Product, PromoCode
from app.models.order import StatusChange
from app.services.customer_email import email_order_received
from app.services.notify import notify_new_order
from app.services.storage import save_image
from app.services.pricing import CartLine, PricedCart, active_offers, price_cart

router = APIRouter(prefix="/api", tags=["shop"])

UPLOADS_DIR = IMAGES_DIR / "uploads"
IMAGE_TYPES = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/heic": ".heic"}
upload_limiter = RateLimiter(max_requests=10, window_seconds=60, detail="Too many uploads. Please wait a minute and try again.")
order_limiter = RateLimiter(max_requests=5, window_seconds=300, detail="Too many orders placed recently. Please wait a few minutes and try again.")
MAX_PENDING_ORDERS_PER_PHONE = 3


def collection(model):
    getter = getattr(model, "get_pymongo_collection", None) or model.get_motor_collection  # Beanie 2.x / 1.x
    return getter()


async def next_number(key: str = "order", start: int = 1000) -> int:
    doc = await collection(Counter).find_one_and_update(
        {"key": key}, {"$inc": {"value": 1}}, upsert=True, return_document=True
    )
    return start + doc["value"]


async def adjust_stock(order: Order, direction: int, items=None):
    """direction -1 when an order is placed, +1 when it is cancelled.
    Pieces marked unavailable already gave their stock back, so they are skipped unless passed in `items`."""
    for it in items if items is not None else [i for i in order.items if i.state != "unavailable"]:
        try:
            p = await Product.get(PydanticObjectId(it.product_id))
        except Exception:
            p = None
        if not p:
            continue
        p.sold_count = max(0, p.sold_count - direction * it.qty)
        variant_tracked = False
        for v in p.variants:
            if v.name == it.variant and v.stock is not None:
                v.stock = max(0, v.stock + direction * it.qty)
                variant_tracked = True
        if not variant_tracked and p.stock is not None:
            p.stock = max(0, p.stock + direction * it.qty)
        await p.save()


async def check_stock(order: Order):
    """Before re-reserving a closed order: 400 if a tracked option no longer has enough stock."""
    short = []
    for it in (i for i in order.items if i.state != "unavailable"):
        try:
            p = await Product.get(PydanticObjectId(it.product_id))
        except Exception:
            p = None
        if not p:
            continue
        tracked = [v for v in p.variants if v.name == it.variant and v.stock is not None]
        for v in tracked:
            if v.stock < it.qty:
                short.append(f"{it.name} ({v.name}): {v.stock} left, order needs {it.qty}")
        if not tracked and p.stock is not None and p.stock < it.qty:
            short.append(f"{it.name}: {p.stock} left, order needs {it.qty}")
    if short:
        raise HTTPException(400, "Not enough stock to reopen: " + "; ".join(short))


async def adjust_promo(order: Order, direction: int):
    if order.promo_code and any(d.kind == "promo" for d in order.discounts):
        await collection(PromoCode).update_one({"code": order.promo_code}, {"$inc": {"used_count": -direction}})


class CartIn(BaseModel):
    items: List[CartLine] = Field(default_factory=list, max_length=50)
    currency: Literal["EGP", "USD"] = "EGP"
    promo_code: Optional[str] = Field(default=None, max_length=40)


class CheckoutIn(CartIn):
    customer: Customer
    items: List[CartLine] = Field(min_length=1, max_length=50)
    payment: Literal["cod", "instapay"] = "cod"


class OrderCreated(BaseModel):
    id: str
    number: int
    subtotal: float
    discount: float
    shipping: Optional[float] = None
    total: float
    currency: str


@router.post("/cart/price", response_model=PricedCart)
async def cart_price(body: CartIn):
    """Preview: totals, offers and promo code result. Never fails; problems come back in `warnings`."""
    return await price_cart(body.items, body.currency, body.promo_code, strict=False)


@router.post("/orders", response_model=OrderCreated, dependencies=[Depends(order_limiter)])
async def place_order(body: CheckoutIn, background: BackgroundTasks):
    phone = body.customer.phone.strip()
    pending_count = await Order.find({"customer.phone": phone, "status": "new"}).count()
    if pending_count >= MAX_PENDING_ORDERS_PER_PHONE:
        raise HTTPException(429, "You already have pending orders awaiting confirmation. Please contact us or wait until they are confirmed.")
    cart = await price_cart(body.items, body.currency, body.promo_code, strict=True)
    order = Order(
        number=await next_number(),
        customer=body.customer,
        items=cart.items,
        subtotal=cart.subtotal,
        discount=cart.discount,
        discounts=cart.discounts,
        discount_label=" + ".join(d.label for d in cart.discounts) or None,
        promo_code=cart.promo.code if cart.promo and cart.promo.valid else None,
        shipping=cart.shipping,
        total=cart.total,
        currency=cart.currency,
        payment=body.payment,
        history=[StatusChange(status="new")],
    )
    await order.insert()
    await adjust_stock(order, -1)
    await adjust_promo(order, -1)
    # Sent before answering (not as a background task): on Vercel the function can be frozen
    # once the response is out, and the alerts would then never go. Failures never block the order.
    await asyncio.gather(notify_new_order(order), email_order_received(order), return_exceptions=True)
    return OrderCreated(id=str(order.id), number=order.number, subtotal=order.subtotal, discount=order.discount,
                        shipping=order.shipping, total=order.total, currency=order.currency)


class OfferOut(BaseModel):
    exclude_categories: List[str] = []
    exclude_product_ids: List[str] = []
    id: str
    name: str
    name_ar: Optional[str] = None
    badge: str
    kind: str
    buy_qty: int
    free_qty: int
    percent: float
    scope: str
    categories: List[str]
    product_ids: List[str]


@router.get("/offers", response_model=List[OfferOut])
async def public_offers():
    """Running offers, so product cards can show a badge (match by scope)."""
    return [OfferOut(id=str(o.id), badge=o.badge or o.name, **o.model_dump(
        include={"name", "name_ar", "kind", "buy_qty", "free_qty", "percent", "scope", "categories", "product_ids",
                 "exclude_categories", "exclude_product_ids"}))
        for o in await active_offers()]


@router.post("/uploads", dependencies=[Depends(upload_limiter)])
async def upload_photo(file: UploadFile = File(...)):
    """Customer photo for a customization (e.g. photo keychain). Returns the URL to put in the cart line."""
    ext = IMAGE_TYPES.get(file.content_type or "")
    if not ext:
        raise HTTPException(400, "Please upload a JPG, PNG, WEBP or HEIC photo")
    data = await file.read(settings.MAX_UPLOAD_MB * 1024 * 1024 + 1)
    if len(data) > settings.MAX_UPLOAD_MB * 1024 * 1024:
        raise HTTPException(400, f"Photo is too big (max {settings.MAX_UPLOAD_MB} MB)")
    return {"url": await save_image("uploads", f"{uuid.uuid4().hex}{ext}", data)}
