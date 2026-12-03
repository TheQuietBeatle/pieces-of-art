"""Works out cart prices: item prices from the database, automatic offers, promo code, shipping.
Used by POST /api/cart/price (preview) and POST /api/orders (checkout), so both always agree."""
import re
from datetime import datetime, timezone
from typing import Dict, List, Optional

from beanie import PydanticObjectId
from fastapi import HTTPException
from pydantic import BaseModel, Field

from app.services.storage import BLOB_URL_RE
from app.models import Offer, OrderItem, Product, PromoCode, SiteSettings
from app.models.order import Discount


DEFAULT_CUSTOMIZATION_MAX_LEN = 200
# customer photos: on this PC (/api/images/uploads/...) or in the Vercel Blob store (live site)
_UPLOAD_PATH_RE = re.compile(r"^(/api/images/|" + BLOB_URL_RE + r")uploads/[a-f0-9]{32}\.(jpg|png|webp|heic)$")


class CartLine(BaseModel):
    product_id: str
    variant: Optional[str] = None
    qty: int = Field(1, ge=1, le=50)
    customization: Dict[str, str] = Field(default_factory=dict)


class PromoResult(BaseModel):
    code: str
    valid: bool
    message: str
    amount: float = 0


class PricedCart(BaseModel):
    items: List[OrderItem]
    subtotal: float
    discounts: List[Discount]
    discount: float
    shipping: Optional[float] = None  # None = shipping confirmed later (by location)
    total: float  # without shipping when shipping is None
    currency: str
    promo: Optional[PromoResult] = None
    warnings: List[str] = []


def _now():
    return datetime.now(timezone.utc)


def _aware(d):
    return d if d is None or d.tzinfo else d.replace(tzinfo=timezone.utc)


def _live(start, end) -> bool:
    n = _now()
    return (start is None or _aware(start) <= n) and (end is None or _aware(end) >= n)


def _in_scope(rule, product: Product) -> bool:
    if product.category in getattr(rule, "exclude_categories", []) or str(product.id) in getattr(
        rule, "exclude_product_ids", []
    ):
        return False
    if rule.scope == "category":
        return product.category in rule.categories
    if rule.scope == "products":
        return str(product.id) in rule.product_ids
    return True


async def get_settings() -> SiteSettings:
    s = await SiteSettings.find_one(SiteSettings.key == "site")
    if not s:
        s = SiteSettings()
        await s.insert()
    return s


async def active_offers() -> List[Offer]:
    offers = await Offer.find(Offer.active == True).to_list()  # noqa: E712
    return sorted([o for o in offers if _live(o.starts_at, o.ends_at)], key=lambda o: -o.priority)


async def price_cart(lines: List[CartLine], currency: str, promo_code: Optional[str], strict: bool) -> PricedCart:
    """strict=True (checkout): any problem is a 400 error. strict=False (cart preview): problems become warnings."""
    warnings: List[str] = []

    def problem(msg):
        if strict:
            raise HTTPException(400, msg)
        warnings.append(msg)

    products: Dict[str, Product] = {}
    for line in lines:
        if line.product_id in products:
            continue
        try:
            p = await Product.get(PydanticObjectId(line.product_id))
        except Exception:
            p = None
        if p and p.is_active:
            products[line.product_id] = p
    if currency == "USD" and any(p.current_prices()[1] is None for p in products.values()):
        currency = "EGP"  # USD only when every item has its own USD price

    items: List[OrderItem] = []
    item_products: List[Product] = []
    for line in lines:
        p = products.get(line.product_id)
        if not p:
            problem(f"A product in your cart is no longer available")
            continue
        if not p.in_stock:
            problem(f"'{p.name}' is out of stock")
            continue
        now_price, now_usd, _, _ = p.current_prices()
        price = now_usd if currency == "USD" else now_price
        if price is None:
            problem(f"'{p.name}' has no price yet, please contact us to order it")
            continue
        pic = p.pic
        variant_tracked = False
        if p.variants:
            names = {v.name: v for v in p.variants}
            if line.variant not in names:
                if strict:
                    raise HTTPException(400, f"Please choose an option for '{p.name}': {', '.join(names)}")
            else:
                v = names[line.variant]
                if v.stock is not None:
                    variant_tracked = True
                    if v.stock < line.qty:
                        msg = f"'{p.name}' ({v.name}) is out of stock" if v.stock == 0 else f"Only {v.stock} left of '{p.name}' ({v.name})"
                        problem(msg)
                        if strict:
                            continue
                pic = v.pic or pic
        if not variant_tracked and p.stock is not None and p.stock < line.qty:
            msg = f"'{p.name}' is out of stock" if p.stock == 0 else f"Only {p.stock} left of '{p.name}'"
            problem(msg)
            if strict:
                continue
        clean_custom: Dict[str, str] = {}
        extras = 0.0
        bad_extra = False
        for c in p.customizations:
            val = (line.customization.get(c.key) or "").strip()
            if not val:
                if strict and c.required:
                    raise HTTPException(400, f"'{p.name}' needs: {c.label}")
                continue
            if c.type == "image":
                if not _UPLOAD_PATH_RE.match(val):
                    if strict:
                        raise HTTPException(400, f"Invalid photo path for '{c.label}'")
                    continue
            else:
                limit = c.max_length or DEFAULT_CUSTOMIZATION_MAX_LEN
                if len(val) > limit:
                    if strict:
                        raise HTTPException(400, f"'{c.label}' can be at most {limit} characters")
                    val = val[:limit]
            clean_custom[c.key] = val
            extra = c.extra_price_usd if currency == "USD" else c.extra_price
            if extra is None and (c.extra_price is not None or c.extra_price_usd is not None):
                problem(f"'{c.label}' on '{p.name}' has no {currency} price yet, please contact us")
                bad_extra = True
            extras += extra or 0
        if bad_extra and strict:
            continue
        items.append(OrderItem(
            product_id=str(p.id), name=p.name, pic=pic, variant=line.variant, qty=line.qty,
            price=round(price + extras, 2), extras=round(extras, 2),
            customization=clean_custom,
        ))
        item_products.append(p)

    subtotal = round(sum(i.price * i.qty for i in items), 2)
    discounts: List[Discount] = []

    # ---- automatic offers: each unit can be used by one offer ----
    units = [{"i": n, "price": it.price, "used": False} for n, it in enumerate(items) for _ in range(it.qty)]
    line_disc = [0.0] * len(items)
    for offer in await active_offers():
        pool = [u for u in units if not u["used"] and _in_scope(offer, item_products[u["i"]])]
        amount = 0.0
        if offer.kind == "buy_x_get_y" and offer.buy_qty > 0 and offer.free_qty > 0:
            group = offer.buy_qty + offer.free_qty
            sets = len(pool) // group
            if sets:
                pool.sort(key=lambda u: -u["price"])
                chosen = pool[: sets * group]
                free = sorted(chosen, key=lambda u: u["price"])[: sets * offer.free_qty]  # cheapest are free
                for u in chosen:
                    u["used"] = True
                for u in free:
                    line_disc[u["i"]] += u["price"]
                    amount += u["price"]
        elif offer.kind == "percent_off" and offer.percent > 0 and pool:
            for u in pool:
                d = round(u["price"] * offer.percent / 100, 2)
                u["used"] = True
                line_disc[u["i"]] += d
                amount += d
        if amount > 0:
            discounts.append(Discount(kind="offer", label=offer.name, amount=round(amount, 2)))
    for n, it in enumerate(items):
        it.discount = round(line_disc[n], 2)

    # ---- promo code ----
    promo_result = None
    code = (promo_code or "").strip().upper()
    if code:
        promo = await PromoCode.find_one(PromoCode.code == code)
        after_offers = subtotal - sum(d.amount for d in discounts)
        msg = None
        if not promo or not promo.active or not _live(promo.starts_at, promo.expires_at):
            msg = "This code is not valid or has expired"
        elif promo.max_uses is not None and promo.used_count >= promo.max_uses:
            msg = "This code has been used up"
        else:
            minimum = promo.min_subtotal_usd if currency == "USD" else promo.min_subtotal
            if minimum and after_offers < minimum:
                msg = f"Spend at least {currency} {minimum:g} to use this code"
        amount = 0.0
        if not msg:
            eligible = sum(
                it.price * it.qty - it.discount for it, p in zip(items, item_products) if _in_scope(promo, p)
            )
            if eligible <= 0:
                msg = "This code doesn't apply to the items in your cart"
            elif promo.kind == "percent":
                amount = eligible * promo.value / 100
            else:
                fixed = promo.value_usd if currency == "USD" else promo.value
                if fixed is None:
                    msg = "This code can't be used with USD prices"
                else:
                    amount = min(fixed, eligible)
        amount = round(amount, 2)
        promo_result = PromoResult(code=code, valid=msg is None, message=msg or "Code applied", amount=amount)
        if msg and strict:
            raise HTTPException(400, msg)
        if amount > 0:
            discounts.append(Discount(kind="promo", label=f"Code {code}", amount=amount))

    discount = round(min(sum(d.amount for d in discounts), subtotal), 2)
    settings = await get_settings()
    after = subtotal - discount
    if currency == "USD":
        shipping, free_over = settings.shipping_usd, settings.free_shipping_over_usd
    else:
        shipping, free_over = settings.shipping_egp, settings.free_shipping_over_egp
    if not items or (free_over is not None and after >= free_over):
        shipping = 0
    total = round(after + (shipping or 0), 2)
    return PricedCart(
        items=items, subtotal=subtotal, discounts=discounts, discount=discount, shipping=shipping,
        total=total, currency=currency, promo=promo_result, warnings=warnings,
    )
