from datetime import datetime, timezone
from typing import List, Literal, Optional

from beanie import Document, Indexed
from pydantic import BaseModel, Field

Scope = Literal["all", "category", "products"]


def now():
    return datetime.now(timezone.utc)


class PromoCode(Document):
    """A code typed at checkout, e.g. WELCOME10."""

    code: Indexed(str, unique=True)  # stored UPPERCASE
    kind: Literal["percent", "fixed"] = "percent"
    value: float  # percent (10 = 10%) or fixed EGP amount
    value_usd: Optional[float] = None  # fixed USD amount (kind=fixed, USD orders); percent ignores it
    min_subtotal: float = 0  # EGP
    min_subtotal_usd: float = 0
    max_uses: Optional[int] = None  # None = unlimited
    used_count: int = 0
    scope: Scope = "all"
    categories: List[str] = Field(default_factory=list)
    product_ids: List[str] = Field(default_factory=list)
    starts_at: Optional[datetime] = None
    expires_at: Optional[datetime] = None
    active: bool = True
    note: Optional[str] = None
    created_at: datetime = Field(default_factory=now)

    class Settings:
        name = "promo_codes"


class Offer(Document):
    """Applied automatically in the cart, e.g. buy 2 get 1 free (cheapest free)."""

    name: str  # shown in the cart, e.g. "Buy 2 get 1 free"
    name_ar: Optional[str] = None
    kind: Literal["buy_x_get_y", "percent_off"] = "buy_x_get_y"
    buy_qty: int = 2  # buy_x_get_y: for every buy_qty + free_qty items...
    free_qty: int = 1  # ...the cheapest free_qty are free
    percent: float = 0  # percent_off
    scope: Scope = "all"
    categories: List[str] = Field(default_factory=list)
    product_ids: List[str] = Field(default_factory=list)
    exclude_categories: List[str] = Field(default_factory=list)  # never applies to these
    exclude_product_ids: List[str] = Field(default_factory=list)
    starts_at: Optional[datetime] = None
    ends_at: Optional[datetime] = None
    active: bool = True
    priority: int = 0  # higher runs first; an item is used by one offer only
    badge: Optional[str] = None  # label for product cards, defaults to name
    created_at: datetime = Field(default_factory=now)

    class Settings:
        name = "offers"


class SiteSettings(Document):
    """One document (key='site') with shop-wide switches."""

    key: Indexed(str, unique=True) = "site"
    locked: bool = False
    lock_password_hash: Optional[str] = None
    lock_message: Optional[str] = "We'll be back soon."
    shipping_egp: Optional[float] = None  # None = "calculated by location", confirmed on WhatsApp
    shipping_usd: Optional[float] = None
    free_shipping_over_egp: Optional[float] = None
    free_shipping_over_usd: Optional[float] = None
    whatsapp_number: Optional[str] = None  # shop's public WhatsApp, e.g. 2010xxxxxxx
    instagram: Optional[str] = None
    instapay_handle: Optional[str] = None  # shown after an InstaPay order
    payment_methods: List[str] = Field(default_factory=lambda: ["cod", "instapay"])
    notify_email: Optional[str] = None  # where new-order emails go
    notify_whatsapp: Optional[str] = None  # owner's number for WhatsApp alerts
    updated_at: datetime = Field(default_factory=now)

    class Settings:
        name = "settings"


class DiscountLine(BaseModel):
    kind: Literal["offer", "promo"]
    label: str
    amount: float
