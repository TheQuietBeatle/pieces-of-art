"""Admin dashboard API. Every route except /login needs:  Authorization: Bearer <token>"""
import re
import uuid
from datetime import datetime, time, timezone
from pathlib import Path
from typing import Dict, List, Literal, Optional

from beanie import PydanticObjectId
from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, Query, Response, UploadFile
from pydantic import BaseModel, Field

from app.core.config import settings
from app.core.security import check_password, create_token, require_admin
from app.models import Category, Customization, Order, Product, Variant
from app.models.order import CLOSED_STATUSES, REJECTED_KEEP, OrderNote, OrderStatus, RejectReason, StatusChange
from app.models.product import Section
from app.services.inventory import (active_items, collection, count_promo_again, release, reserve,
                                    unclaim_promo, uses_promo)
from app.services.customer_email import email_status_change
from app.services.notify import whatsapp_link
from app.services.storage import save_image
from app.routes.schemas import ProductOut, product_out

router = APIRouter(prefix="/api/admin", tags=["admin"])
auth = [Depends(require_admin)]


# ---------- login ----------
class LoginIn(BaseModel):
    password: str


@router.post("/login")
async def login(body: LoginIn):
    if not settings.ADMIN_PASSWORD:
        raise HTTPException(503, "Admin login is off: set ADMIN_PASSWORD in Backend/.env")
    if not check_password(body.password):
        raise HTTPException(401, "Wrong password")
    return {"token": create_token(), "expires_in_hours": settings.ADMIN_TOKEN_HOURS}


# ---------- products ----------
class AdminProductOut(ProductOut):
    is_active: bool = True


def admin_product_out(p: Product) -> AdminProductOut:
    data = product_out(p).model_dump()
    # admin edits the stored values, not the "after sale ended" view
    data.update(price=p.price, price_usd=p.price_usd, compare_at_price=p.compare_at_price,
                compare_at_price_usd=p.compare_at_price_usd)
    return AdminProductOut(**data, is_active=p.is_active)


class ProductIn(BaseModel):
    name: str
    desc: str = ""
    pic: str = ""
    price: Optional[float] = None
    price_usd: Optional[float] = None
    compare_at_price: Optional[float] = None
    compare_at_price_usd: Optional[float] = None
    sale_ends_at: Optional[datetime] = None
    material: Optional[str] = None
    gender: Optional[Literal["women", "men", "unisex"]] = None
    tags: List[str] = []
    customizations: List[Customization] = []
    name_ar: Optional[str] = None
    desc_ar: Optional[str] = None
    category: str = "uncategorized"
    pics: List[str] = []
    variants: List[Variant] = []
    size: Optional[str] = None
    subtitle: Optional[str] = None
    subtitle_ar: Optional[str] = None
    sku: Optional[str] = None
    sections: List[Section] = []
    related_ids: List[str] = []
    badge: Optional[str] = None
    in_stock: bool = True
    stock: Optional[int] = Field(default=None, ge=0)
    featured: bool = False
    is_active: bool = True


class ProductPatch(BaseModel):
    """Send only the fields you change."""

    name: Optional[str] = None
    desc: Optional[str] = None
    pic: Optional[str] = None
    price: Optional[float] = None
    price_usd: Optional[float] = None
    compare_at_price: Optional[float] = None
    compare_at_price_usd: Optional[float] = None
    sale_ends_at: Optional[datetime] = None
    material: Optional[str] = None
    gender: Optional[Literal["women", "men", "unisex"]] = None
    tags: Optional[List[str]] = None
    customizations: Optional[List[Customization]] = None
    name_ar: Optional[str] = None
    desc_ar: Optional[str] = None
    category: Optional[str] = None
    pics: Optional[List[str]] = None
    variants: Optional[List[Variant]] = None
    size: Optional[str] = None
    subtitle: Optional[str] = None
    subtitle_ar: Optional[str] = None
    sku: Optional[str] = None
    sections: Optional[List[Section]] = None
    related_ids: Optional[List[str]] = None
    badge: Optional[str] = None
    in_stock: Optional[bool] = None
    stock: Optional[int] = Field(default=None, ge=0)
    featured: Optional[bool] = None
    is_active: Optional[bool] = None


async def load_product(product_id: str) -> Product:
    try:
        p = await Product.get(PydanticObjectId(product_id))
    except Exception:
        p = None
    if not p:
        raise HTTPException(404, "Product not found")
    return p


def clean_tags(tags):
    return sorted({t.strip().lower() for t in tags if t and t.strip()})


@router.get("/products", response_model=List[AdminProductOut], dependencies=auth)
async def admin_list_products(
    q: Optional[str] = None,
    category: Optional[str] = None,
    status: Optional[Literal["active", "hidden", "out_of_stock"]] = None,
):
    filters: Dict = {"is_sample": {"$ne": True}}
    if category:
        filters["category"] = category
    if status == "active":
        filters["is_active"] = True
    elif status == "hidden":
        filters["is_active"] = False
    elif status == "out_of_stock":
        filters["$or"] = [{"in_stock": False}, {"stock": 0}]
    if q and q.strip():
        term = {"$regex": re.escape(q.strip()), "$options": "i"}
        search = [{"name": term}, {"name_ar": term}, {"sku": term}]
        filters["$and"] = [{"$or": search}] + ([{"$or": filters.pop("$or")}] if "$or" in filters else [])
    items = await Product.find(filters).sort("-created_at").to_list()
    return [admin_product_out(p) for p in items]


@router.post("/products", response_model=AdminProductOut, status_code=201, dependencies=auth)
async def admin_create_product(body: ProductIn):
    data = body.model_dump()
    data["tags"] = clean_tags(data["tags"])
    p = Product(**data)
    await p.insert()
    return admin_product_out(p)


@router.get("/products/{product_id}", response_model=AdminProductOut, dependencies=auth)
async def admin_get_product(product_id: str):
    return admin_product_out(await load_product(product_id))


@router.patch("/products/{product_id}", response_model=AdminProductOut, dependencies=auth)
async def admin_update_product(product_id: str, body: ProductPatch):
    p = await load_product(product_id)
    changes = body.model_dump(exclude_unset=True)
    if "tags" in changes:
        changes["tags"] = clean_tags(changes["tags"] or [])
    sent = set()
    for k, v in changes.items():
        if k in {"name", "desc", "pic", "category", "tags", "pics", "variants", "customizations",
                 "sections", "related_ids", "in_stock", "featured", "is_active"} and v is None:
            continue  # these can't be empty/null
        setattr(p, k, v)
        sent.add(k)
    if sent:
        # $set only what was sent, never the whole product: a full save would overwrite stock and
        # sold counts that a checkout changed while the editor was open.
        await collection(Product).update_one({"_id": p.id}, {"$set": p.model_dump(by_alias=True, include=sent)})
    return admin_product_out(await load_product(product_id))


class RestockIn(BaseModel):
    add: int = Field(default=0, ge=0, le=100000)  # pieces added to the product's own stock
    variants: Dict[str, int] = Field(default_factory=dict)  # {"gold": 3}: pieces added per option


@router.post("/products/{product_id}/restock", response_model=AdminProductOut, dependencies=auth)
async def admin_restock_product(product_id: str, body: RestockIn):
    """Add pieces to stock with $inc, so a sale happening at the same moment isn't lost."""
    p = await load_product(product_id)
    col = collection(Product)
    added = 0
    for name, n in body.variants.items():
        if n <= 0:
            continue
        if not any(v.name == name for v in p.variants):
            raise HTTPException(400, f"No option called '{name}' on this product")
        # an option whose stock wasn't counted yet starts from 0
        await col.update_one({"_id": p.id, "variants": {"$elemMatch": {"name": name, "stock": None}}},
                             {"$set": {"variants.$.stock": 0}})
        await col.update_one({"_id": p.id, "variants.name": name}, {"$inc": {"variants.$.stock": n}})
        added += n
    if body.add > 0:
        await col.update_one({"_id": p.id, "stock": None}, {"$set": {"stock": 0}})
        await col.update_one({"_id": p.id}, {"$inc": {"stock": body.add}})
        added += body.add
    if added:
        await col.update_one({"_id": p.id}, {"$set": {"in_stock": True}})  # back on sale
    return admin_product_out(await load_product(product_id))


@router.delete("/products/{product_id}", status_code=204, dependencies=auth)
async def admin_delete_product(product_id: str):
    p = await load_product(product_id)
    await p.delete()  # past orders keep their own copy of name, photo and price
    return Response(status_code=204)


# ---------- orders ----------
class OrderOut(BaseModel):
    id: str
    number: int
    created_at: datetime
    updated_at: datetime
    status: str
    customer: dict
    items: List[dict]
    subtotal: float
    discount: float
    discount_label: Optional[str] = None
    discounts: List[dict] = []
    promo_code: Optional[str] = None
    shipping: Optional[float] = None
    total: float
    currency: str
    payment: str
    history: List[dict] = []
    payment_status: str = "pending"
    payment_ref: Optional[str] = None
    payment_proof: Optional[str] = None
    reject_reason: Optional[str] = None
    reject_message: Optional[str] = None
    rejected_at: Optional[datetime] = None
    tracking_number: Optional[str] = None
    purge_at: Optional[datetime] = None  # when a rejected order will be erased
    notes: List[dict] = []
    whatsapp_link: str = ""  # opens a WhatsApp chat with the customer


def customer_message(o: Order) -> str:
    """Text pre-filled in the WhatsApp chat with the customer. Once the order is confirmed it is the
    full confirmation (pieces, total, shipping), so the owner only has to press send."""
    hi = f"Hi {o.customer.name}, this is Pieces of Art about your order #{o.number}."
    if o.status != "confirmed":
        return hi
    cur = o.currency
    lines = [f"Hi {o.customer.name}, your Pieces of Art order #{o.number} is confirmed ✨", ""]
    for it in o.items:
        name = it.name + (f" ({it.variant})" if it.variant else "")
        if it.state == "unavailable":
            lines.append(f"✗ {name}: sorry, not available (not charged)")
        else:
            lines.append(f"✓ {it.qty} x {name}")
    lines.append("")
    if o.discount:
        lines.append(f"Discount: -{cur} {o.discount:g}")
    lines.append(f"Shipping: {cur} {o.shipping:g}" if o.shipping is not None else "Shipping: we'll confirm the fee for your area")
    lines.append(f"Total: {cur} {o.total:g}" + ("" if o.shipping is not None else " + shipping"))
    lines.append("Payment: " + ("InstaPay" if o.payment == "instapay" else "Cash on delivery"))
    lines.append(f"Delivering to: {o.customer.address}" + (f", {o.customer.city}" if o.customer.city else ""))
    lines += ["", "Thank you for shopping with us!"]
    return "\n".join(lines)


def order_out(o: Order) -> OrderOut:
    d = o.model_dump(mode="json", exclude={"id", "revision_id"})
    return OrderOut(id=str(o.id), whatsapp_link=whatsapp_link(o.customer.phone, customer_message(o)), **d)


@router.get("/orders", response_model=List[OrderOut], dependencies=auth)
async def admin_list_orders(
    status: Optional[OrderStatus] = None,
    q: Optional[str] = Query(None, description="Order number, customer name, phone or email"),
    limit: int = Query(100, ge=1, le=500),
    skip: int = Query(0, ge=0),
):
    filters: Dict = {}
    if status:
        filters["status"] = status
    if q:
        q = q.strip().lstrip("#")
        ors = [{f"customer.{f}": {"$regex": q, "$options": "i"}} for f in ("name", "phone", "email")]
        if q.isdigit():
            ors.append({"number": int(q)})
        filters["$or"] = ors
    items = await Order.find(filters).sort("-created_at").skip(skip).limit(limit).to_list()
    return [order_out(o) for o in items]


async def load_order(order_id: str) -> Order:
    try:
        o = await Order.get(PydanticObjectId(order_id))
    except Exception:
        o = None
    if not o:
        raise HTTPException(404, "Order not found")
    return o


async def lock_order(order_id: str) -> Order:
    """Load an order to change it. The version is bumped atomically right away, so if two changes
    to the same order arrive together (double click, two tabs) only the first goes through and
    the other gets a 409 instead of returning stock or counting a promo code twice."""
    o = await load_order(order_id)
    was = o.version or 0
    r = await collection(Order).update_one(
        {"_id": o.id, "version": {"$in": [0, None]} if was == 0 else was}, {"$inc": {"version": 1}}
    )
    if not r.matched_count:
        raise HTTPException(409, "This order was just changed (maybe in another tab). Reload the page and try again.")
    o.version = was + 1
    return o


@router.get("/orders/{order_id}", response_model=OrderOut, dependencies=auth)
async def admin_get_order(order_id: str):
    return order_out(await load_order(order_id))


class CustomerPatch(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    phone: Optional[str] = Field(default=None, min_length=4, max_length=40)
    email: Optional[str] = Field(default=None, max_length=254)
    address: Optional[str] = Field(default=None, min_length=1, max_length=300)
    city: Optional[str] = Field(default=None, max_length=100)
    country: Optional[str] = Field(default=None, max_length=100)
    notes: Optional[str] = Field(default=None, max_length=500)


class OrderPatch(BaseModel):
    """Send only what changes."""

    status: Optional[OrderStatus] = None
    note: Optional[str] = Field(default=None, max_length=500)  # goes on the history entry
    tracking_number: Optional[str] = Field(default=None, max_length=80)
    notify: bool = True  # email the customer about a status change
    customer: Optional[CustomerPatch] = None
    shipping: Optional[float] = Field(default=None, ge=0)  # confirmed shipping fee; total is recalculated


async def set_status(o: Order, status: str, background: BackgroundTasks, notify: bool, **change):
    """Move an order to a new status: stock/promo bookkeeping, history entry, optional email."""
    was_closed, now_closed = o.status in CLOSED_STATUSES, status in CLOSED_STATUSES
    if now_closed and not was_closed:
        await release(active_items(o))  # give stock back, lower sold count
        if uses_promo(o):
            await unclaim_promo(o.promo_code)
    elif was_closed and not now_closed:
        try:
            await reserve(active_items(o), hint="")  # atomic: 409 if a piece sold out meanwhile
        except HTTPException as e:
            raise HTTPException(400, "Not enough stock to reopen: " + e.detail)
        if uses_promo(o):
            await count_promo_again(o.promo_code)
    if status != "rejected":
        o.purge_at = None  # reopened or moved on: keep it
    o.status = status
    o.history.append(StatusChange(status=status, by=ADMIN_NAME, **change))
    o.updated_at = datetime.now(timezone.utc)
    await o.save()
    if notify:
        # awaited, not a background task: on Vercel the function may stop once the response is sent
        await email_status_change(o)  # only sends if the customer gave an email


ADMIN_NAME = "Youanna"


@router.patch("/orders/{order_id}", response_model=OrderOut, dependencies=auth)
async def admin_update_order(order_id: str, body: OrderPatch, background: BackgroundTasks):
    o = await lock_order(order_id)
    sent = body.model_dump(exclude_unset=True)
    if body.tracking_number is not None:
        o.tracking_number = body.tracking_number.strip() or None
    if body.customer is not None:
        for k, v in body.customer.model_dump(exclude_unset=True).items():
            if v is None and k in {"name", "phone", "address"}:
                continue  # required fields can't be emptied
            setattr(o.customer, k, v)
    if "shipping" in sent:
        o.shipping = body.shipping
        recalc_totals(o)
    if body.status and body.status != o.status:
        if body.status == "rejected":
            raise HTTPException(400, "Use POST /api/admin/orders/{id}/reject to reject an order")
        await set_status(o, body.status, background, body.notify, note=body.note,
                         tracking_number=o.tracking_number if body.status in {"picked_up", "out_for_delivery", "shipped"} else None)
    else:
        if body.note:
            o.notes.append(OrderNote(text=body.note, by=ADMIN_NAME))
        o.updated_at = datetime.now(timezone.utc)
        await o.save()
    return order_out(o)


def recalc_totals(o: Order):
    """Totals from the pieces still in the order (unavailable ones are left out)."""
    kept = [it for it in o.items if it.state != "unavailable"]
    o.subtotal = round(sum(it.price * it.qty for it in kept), 2)
    offers = sum(it.discount for it in kept)
    promo = sum(d.amount for d in o.discounts if d.kind == "promo")
    o.discount = round(min(offers + promo, o.subtotal), 2)
    o.total = round(o.subtotal - o.discount + (o.shipping or 0), 2)


class ItemStateIn(BaseModel):
    state: Literal["pending", "confirmed", "unavailable"]
    notify: bool = True  # email the customer when this completes the check and the order is confirmed


@router.post("/orders/{order_id}/items/{index}", response_model=OrderOut, dependencies=auth)
async def admin_set_item_state(order_id: str, index: int, body: ItemStateIn, background: BackgroundTasks):
    """Confirm one piece of a pending order, or mark it unavailable. When every piece has been checked
    and at least one is confirmed, the order moves to Confirmed by itself (and the customer is emailed)."""
    o = await lock_order(order_id)
    if o.status != "new":
        raise HTTPException(400, "Pieces can only be checked while the order is pending")
    if not 0 <= index < len(o.items):
        raise HTTPException(404, "No such item in this order")
    it = o.items[index]
    if it.state == body.state:
        return order_out(o)
    if body.state == "unavailable":
        await release([it])  # put it back on sale
    elif it.state == "unavailable":
        await reserve([it], hint=". Restock it first.")  # take it again (409 if it sold out meanwhile)
    it.state = body.state
    recalc_totals(o)
    o.updated_at = datetime.now(timezone.utc)
    states = [i.state for i in o.items]
    if "pending" not in states and "confirmed" in states:
        left_out = [i.name for i in o.items if i.state == "unavailable"]
        note = ("Not available: " + ", ".join(left_out)) if left_out else "All pieces confirmed"
        await set_status(o, "confirmed", background, body.notify, note=note)
    else:
        await o.save()
    return order_out(o)


class RejectIn(BaseModel):
    reason: RejectReason
    message: Optional[str] = Field(default=None, max_length=1000)
    notify: bool = True


@router.post("/orders/{order_id}/reject", response_model=OrderOut, dependencies=auth)
async def admin_reject_order(order_id: str, body: RejectIn, background: BackgroundTasks):
    o = await lock_order(order_id)
    if o.status == "rejected":
        raise HTTPException(400, "This order is already rejected")
    if o.status == "delivered":
        raise HTTPException(400, "A delivered order can't be rejected")
    o.reject_reason, o.reject_message = body.reason, (body.message or "").strip() or None
    o.rejected_at = datetime.now(timezone.utc)
    o.purge_at = o.rejected_at + REJECTED_KEEP  # erased automatically after this unless reopened
    await set_status(o, "rejected", background, body.notify, reason=body.reason, note=o.reject_message)
    return order_out(o)


@router.post("/orders/{order_id}/reopen", response_model=OrderOut, dependencies=auth)
async def admin_reopen_order(order_id: str, background: BackgroundTasks):
    o = await lock_order(order_id)
    if o.status not in CLOSED_STATUSES:
        raise HTTPException(400, "Only rejected or cancelled orders can be reopened")
    await set_status(o, "new", background, False, note="Reopened")
    return order_out(o)


class PaymentIn(BaseModel):
    status: Literal["paid", "not_received"]
    ref: Optional[str] = Field(default=None, max_length=120)


@router.post("/orders/{order_id}/payment", response_model=OrderOut, dependencies=auth)
async def admin_order_payment(order_id: str, body: PaymentIn):
    o = await lock_order(order_id)
    o.payment_status = body.status
    if body.ref:
        o.payment_ref = body.ref.strip()
    o.history.append(StatusChange(status=o.status, by=ADMIN_NAME,
                                  note="Marked as paid" if body.status == "paid" else "Payment not received"))
    o.updated_at = datetime.now(timezone.utc)
    await o.save()
    return order_out(o)


class NoteIn(BaseModel):
    text: str = Field(min_length=1, max_length=1000)


@router.post("/orders/{order_id}/notes", response_model=OrderOut, dependencies=auth)
async def admin_order_note(order_id: str, body: NoteIn):
    o = await lock_order(order_id)
    o.notes.append(OrderNote(text=body.text.strip(), by=ADMIN_NAME))
    o.updated_at = datetime.now(timezone.utc)
    await o.save()
    return order_out(o)


# ---------- dashboard ----------
class StatsOut(BaseModel):
    today_orders: int
    pending_orders: int
    revenue_egp: float  # all orders that are not cancelled
    revenue_usd: float
    revenue_today_egp: float
    low_stock: int
    low_stock_products: List[AdminProductOut]
    best_sellers: List[ProductOut]


LOW_STOCK = 2


def is_low(p: Product) -> bool:
    if not p.in_stock or (p.stock is not None and p.stock <= LOW_STOCK):
        return True
    return any(v.stock is not None and v.stock <= LOW_STOCK for v in p.variants)


@router.get("/stats", response_model=StatsOut, dependencies=auth)
async def admin_stats():
    start = datetime.combine(datetime.now(timezone.utc).date(), time.min, tzinfo=timezone.utc)
    orders = await Order.find({"status": {"$nin": list(CLOSED_STATUSES)}}).to_list()
    today = [o for o in orders if (o.created_at.replace(tzinfo=o.created_at.tzinfo or timezone.utc)) >= start]
    prods = await Product.find({"is_active": True, "is_sample": {"$ne": True}}).to_list()
    low = [p for p in prods if is_low(p)]
    best = sorted([p for p in prods if p.sold_count > 0], key=lambda p: -p.sold_count)[:5]
    return StatsOut(
        today_orders=len(today),
        pending_orders=sum(1 for o in orders if o.status in ("new", "confirmed")),
        revenue_egp=round(sum(o.total for o in orders if o.currency == "EGP"), 2),
        revenue_usd=round(sum(o.total for o in orders if o.currency == "USD"), 2),
        revenue_today_egp=round(sum(o.total for o in today if o.currency == "EGP"), 2),
        low_stock=len(low),
        low_stock_products=[admin_product_out(p) for p in low[:20]],
        best_sellers=[product_out(p) for p in best],
    )


@router.get("/categories", dependencies=auth)
async def admin_categories():
    return [c.model_dump(include={"slug", "name", "name_ar", "group"}) for c in await Category.find_all().sort("+order").to_list()]


# ---------- product photos ----------
MAX_PHOTOS_PER_UPLOAD = 10


def sniff_image(data: bytes) -> Optional[str]:
    """File extension from the file's first bytes (don't trust the browser's content type)."""
    if data[:3] == b"\xff\xd8\xff":
        return ".jpg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return ".png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return ".webp"
    if data[4:8] == b"ftyp" and data[8:12] in (b"heic", b"heix", b"mif1", b"msf1"):
        return ".heic"  # most browsers can't show these, so product photos refuse them
    return None


def safe_stem(filename: str) -> str:
    stem = Path(filename or "photo").stem.lower()
    stem = re.sub(r"[^a-z0-9]+", "-", stem).strip("-")[:40]
    return stem or "photo"


class PhotoOut(BaseModel):
    url: str  # put this in a product's pic, pics or a variant's pic
    name: str  # original file name, so the editor can show which is which


@router.post("/uploads", response_model=List[PhotoOut], dependencies=auth)
async def upload_product_photos(files: List[UploadFile] = File(...)):
    """Upload 1-10 product photos (JPG, PNG or WEBP). Returns their URLs in the same order.
    Saving a URL on a product is a separate PATCH /api/admin/products/{id} (pic / pics / variants[].pic)."""
    if not files:
        raise HTTPException(400, "Choose at least one photo")
    if len(files) > MAX_PHOTOS_PER_UPLOAD:
        raise HTTPException(400, f"Upload at most {MAX_PHOTOS_PER_UPLOAD} photos at a time")
    limit = settings.MAX_UPLOAD_MB * 1024 * 1024
    ready = []
    for f in files:
        data = await f.read(limit + 1)
        if len(data) > limit:
            raise HTTPException(400, f"'{f.filename}' is too big (max {settings.MAX_UPLOAD_MB} MB)")
        ext = sniff_image(data)
        if ext == ".heic":
            raise HTTPException(400, f"'{f.filename}' is an iPhone HEIC photo, which most browsers can't show. "
                                     "Please save it as JPG and upload again")
        if not ext:
            raise HTTPException(400, f"'{f.filename}' is not a JPG, PNG or WEBP photo")
        ready.append((f.filename or "photo", ext, data))
    out = []
    for filename, ext, data in ready:
        name = f"{safe_stem(filename)}-{uuid.uuid4().hex[:8]}{ext}"
        out.append(PhotoOut(url=await save_image("products", name, data), name=filename))
    return out
