from datetime import datetime, timezone
from typing import List, Literal, Optional

from beanie import Document, Indexed
from pydantic import BaseModel, Field


class Variant(BaseModel):
    """A version of the same item, e.g. silver or gold."""

    name: str  # "silver" | "gold" | ...
    stock: Optional[int] = None  # None = not tracked
    pic: Optional[str] = None  # optional photo for this variant


class Customization(BaseModel):
    """Something the customer fills in, e.g. the name on a necklace or a photo."""

    key: str  # e.g. "name", "photo" (stored on the cart line / order)
    type: Literal["text", "image"] = "text"
    label: str  # shown to the customer, e.g. "Name on necklace"
    label_ar: Optional[str] = None
    required: bool = True
    max_length: Optional[int] = None  # for text
    extra_price: Optional[float] = None  # EGP added to the unit price when the customer fills this in
    extra_price_usd: Optional[float] = None


class Section(BaseModel):
    """An extra block on the product page, e.g. "Materials & care" (shown as a collapsible section)."""

    title: str
    body: str = ""
    title_ar: Optional[str] = None
    body_ar: Optional[str] = None


class Product(Document):
    # --- core fields (what Oga asked for: id, pic, name, desc, price) ---
    # id is MongoDB's own _id, returned to the frontend as "id".
    name: str
    desc: str = ""
    pic: str = ""  # main photo: full URL or /api/images/<file>
    price: Optional[float] = None  # EGP; None = price not set yet ("price on request")

    # --- optional extras the shop needs ---
    price_usd: Optional[float] = None  # set by hand, NOT converted from EGP
    compare_at_price: Optional[float] = None  # old EGP price shown crossed out when on offer
    compare_at_price_usd: Optional[float] = None
    sale_ends_at: Optional[datetime] = None  # after this, price goes back to compare_at_price
    material: Optional[str] = None  # e.g. "Stainless steel"
    gender: Optional[Literal["women", "men", "unisex"]] = None
    tags: List[str] = Field(default_factory=list)  # lowercase words used for related products
    sold_count: int = 0  # raised when orders are placed; drives "best selling"
    customizations: List[Customization] = Field(default_factory=list)
    name_ar: Optional[str] = None
    desc_ar: Optional[str] = None
    category: Indexed(str) = "uncategorized"  # Category.slug
    pics: List[str] = Field(default_factory=list)  # extra photos
    variants: List[Variant] = Field(default_factory=list)
    size: Optional[str] = None  # e.g. "50 ml" for perfumes
    subtitle: Optional[str] = None  # small line above the name, e.g. "Set of 5 bracelets · Stainless steel"
    subtitle_ar: Optional[str] = None
    sku: Optional[str] = None  # the shop's own code, e.g. "POA-BR-005"
    sections: List[Section] = Field(default_factory=list)  # extra collapsible blocks (care, shipping...)
    related_ids: List[str] = Field(default_factory=list)  # hand-picked "You may also like" (shown first)
    badge: Optional[str] = None  # e.g. "Buy 2 get 1" (offers engine comes later)
    in_stock: bool = True  # admin "mark out of stock" switch
    stock: Optional[int] = Field(default=None, ge=0)  # None = not tracked (used when variants don't track stock)
    featured: bool = False  # shows in "New arrivals"
    is_active: bool = True  # hidden from the shop when False
    is_sample: bool = False  # created by seed.py, safe to delete
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    def current_prices(self):
        """(price, price_usd, compare_at, compare_at_usd) right now, after a timed sale has ended."""
        end = self.sale_ends_at
        if end is not None and end.tzinfo is None:
            end = end.replace(tzinfo=timezone.utc)
        if end is not None and end < datetime.now(timezone.utc):
            return (
                self.compare_at_price if self.compare_at_price is not None else self.price,
                self.compare_at_price_usd if self.compare_at_price_usd is not None else self.price_usd,
                None,
                None,
            )
        return self.price, self.price_usd, self.compare_at_price, self.compare_at_price_usd

    class Settings:
        name = "products"
