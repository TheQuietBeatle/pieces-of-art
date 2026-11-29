"""Checkout (public): place an order, upload a customization photo."""
import uuid
from typing import Dict, List, Literal, Optional

from beanie import PydanticObjectId
from fastapi import APIRouter, File, HTTPException, UploadFile
from pydantic import BaseModel, Field

from app.core.config import IMAGES_DIR, settings
from app.models import Counter, Customer, Order, OrderItem, Product
from app.models.order import StatusChange

router = APIRouter(prefix="/api", tags=["orders"])

UPLOADS_DIR = IMAGES_DIR / "uploads"
IMAGE_TYPES = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/heic": ".heic"}


def collection(model):
    # Beanie 2.x vs 1.x
    getter = getattr(model, "get_pymongo_collection", None) or model.get_motor_collection
    return getter()


async def next_number(key: str = "order", start: int = 1000) -> int:
    doc = await collection(Counter).find_one_and_update(
        {"key": key}, {"$inc": {"value": 1}}, upsert=True, return_document=True
    )
    return start + doc["value"]


class CartLine(BaseModel):
    product_id: str
    variant: Optional[str] = None
    qty: int = Field(1, ge=1, le=50)
    customization: Dict[str, str] = Field(default_factory=dict)  # photo -> URL from /api/uploads


class CheckoutIn(BaseModel):
    customer: Customer
    items: List[CartLine] = Field(min_length=1)
    currency: Literal["EGP", "USD"] = "EGP"
    payment: str = "cod"
    promo_code: Optional[str] = None  # stored now; discounts come with the promo/offers feature


class OrderCreated(BaseModel):
    id: str
    number: int
    total: float
    currency: str


async def build_items(lines: List[CartLine], currency: str):
    products = {}
    for line in lines:
        try:
            p = await Product.get(PydanticObjectId(line.product_id))
        except Exception:
            p = None
        if not p or not p.is_active:
            raise HTTPException(400, f"Product {line.product_id} is no longer available")
        products[line.product_id] = p
    # USD only when every item has a USD price; otherwise the whole order is in EGP.
    if currency == "USD" and any(p.price_usd is None for p in products.values()):
        currency = "EGP"

    items = []
    for line in lines:
        p = products[line.product_id]
        if not p.in_stock:
            raise HTTPException(400, f"'{p.name}' is out of stock")
        price = p.price_usd if currency == "USD" else p.price
        if price is None:
            raise HTTPException(400, f"'{p.name}' has no price yet, please contact us to order it")
        pic = p.pic
        if p.variants:
            names = {v.name: v for v in p.variants}
            if line.variant not in names:
                raise HTTPException(400, f"Please choose an option for '{p.name}': {', '.join(names)}")
            v = names[line.variant]
            if v.stock is not None and v.stock < line.qty:
                raise HTTPException(400, f"Only {v.stock} left of '{p.name}' ({v.name})")
            pic = v.pic or pic
        for c in p.customizations:
            if c.required and not (line.customization.get(c.key) or "").strip():
                raise HTTPException(400, f"'{p.name}' needs: {c.label}")
            val = line.customization.get(c.key, "")
            if c.type == "text" and c.max_length and len(val) > c.max_length:
                raise HTTPException(400, f"'{c.label}' can be at most {c.max_length} characters")
        items.append(OrderItem(
            product_id=str(p.id), name=p.name, pic=pic, variant=line.variant, qty=line.qty,
            price=price, customization={k: v.strip() for k, v in line.customization.items() if v.strip()},
        ))
    return items, products, currency


async def adjust_stock(order: Order, direction: int):
    """direction -1 when an order is placed, +1 when it is cancelled."""
    for it in order.items:
        try:
            p = await Product.get(PydanticObjectId(it.product_id))
        except Exception:
            p = None
        if not p:
            continue
        p.sold_count = max(0, p.sold_count - direction * it.qty)
        for v in p.variants:
            if v.name == it.variant and v.stock is not None:
                v.stock = max(0, v.stock + direction * it.qty)
        await p.save()


@router.post("/orders", response_model=OrderCreated)
async def place_order(body: CheckoutIn):
    items, _, currency = await build_items(body.items, body.currency)
    subtotal = round(sum(i.price * i.qty for i in items), 2)
    order = Order(
        number=await next_number(),
        customer=body.customer,
        items=items,
        subtotal=subtotal,
        total=subtotal,
        currency=currency,
        payment=body.payment,
        promo_code=(body.promo_code or "").strip().upper() or None,
        history=[StatusChange(status="new")],
    )
    await order.insert()
    await adjust_stock(order, -1)
    # Later: WhatsApp / email notification to the owner.
    return OrderCreated(id=str(order.id), number=order.number, total=order.total, currency=order.currency)


@router.post("/uploads")
async def upload_photo(file: UploadFile = File(...)):
    """Customer photo for a customization (e.g. photo keychain). Returns the URL to put in the cart line."""
    ext = IMAGE_TYPES.get(file.content_type or "")
    if not ext:
        raise HTTPException(400, "Please upload a JPG, PNG, WEBP or HEIC photo")
    data = await file.read(settings.MAX_UPLOAD_MB * 1024 * 1024 + 1)
    if len(data) > settings.MAX_UPLOAD_MB * 1024 * 1024:
        raise HTTPException(400, f"Photo is too big (max {settings.MAX_UPLOAD_MB} MB)")
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    name = f"{uuid.uuid4().hex}{ext}"
    (UPLOADS_DIR / name).write_bytes(data)
    return {"url": f"/api/images/uploads/{name}"}
