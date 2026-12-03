"""Admin dashboard API. Every route except /login needs:  Authorization: Bearer <token>"""
from datetime import datetime, time, timezone
from typing import Dict, List, Literal, Optional

from beanie import PydanticObjectId
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel, Field

from app.core.config import settings
from app.core.security import check_password, create_token, require_admin
from app.models import Category, Customization, Order, Product, Variant
from app.models.order import OrderStatus, StatusChange
from app.routes.orders import adjust_promo, adjust_stock
from app.services.notify import whatsapp_link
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
    return AdminProductOut(**product_out(p).model_dump(), is_active=p.is_active)


class ProductIn(BaseModel):
    name: str
    desc: str = ""
    pic: str = ""
    price: Optional[float] = None
    price_usd: Optional[float] = None
    compare_at_price: Optional[float] = None
    compare_at_price_usd: Optional[float] = None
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
    badge: Optional[str] = None
    in_stock: bool = True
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
    badge: Optional[str] = None
    in_stock: Optional[bool] = None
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
        filters["in_stock"] = False
    if q:
        filters["name"] = {"$regex": q, "$options": "i"}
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
    for k, v in changes.items():
        if k in {"name", "desc", "pic", "category", "tags", "pics", "variants", "customizations",
                 "in_stock", "featured", "is_active"} and v is None:
            continue  # these can't be empty/null
        setattr(p, k, v)
    await p.save()
    return admin_product_out(p)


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
    shipping: float
    total: float
    currency: str
    payment: str
    history: List[dict] = []
    whatsapp_link: str = ""  # opens a WhatsApp chat with the customer


def order_out(o: Order) -> OrderOut:
    d = o.model_dump(mode="json", exclude={"id", "revision_id"})
    msg = f"Hi {o.customer.name}, this is Pieces of Art about your order #{o.number}."
    return OrderOut(id=str(o.id), whatsapp_link=whatsapp_link(o.customer.phone, msg), **d)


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


@router.get("/orders/{order_id}", response_model=OrderOut, dependencies=auth)
async def admin_get_order(order_id: str):
    return order_out(await load_order(order_id))


class OrderPatch(BaseModel):
    status: OrderStatus


@router.patch("/orders/{order_id}", response_model=OrderOut, dependencies=auth)
async def admin_update_order(order_id: str, body: OrderPatch):
    o = await load_order(order_id)
    if body.status != o.status:
        if body.status == "cancelled":
            await adjust_stock(o, +1)  # give stock back, lower sold count
            await adjust_promo(o, +1)
        elif o.status == "cancelled":
            await adjust_stock(o, -1)
            await adjust_promo(o, -1)
        o.status = body.status
        o.history.append(StatusChange(status=body.status))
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
    return (not p.in_stock) or any(v.stock is not None and v.stock <= LOW_STOCK for v in p.variants)


@router.get("/stats", response_model=StatsOut, dependencies=auth)
async def admin_stats():
    start = datetime.combine(datetime.now(timezone.utc).date(), time.min, tzinfo=timezone.utc)
    orders = await Order.find(Order.status != "cancelled").to_list()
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
