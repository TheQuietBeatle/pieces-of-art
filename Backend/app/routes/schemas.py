from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel

from app.models.product import Section
from app.models import Category, Customization, Product, Variant


class CategoryOut(BaseModel):
    slug: str
    name: str
    name_ar: Optional[str] = None
    group: str
    image: Optional[str] = None


class ProductOut(BaseModel):
    id: str
    name: str
    desc: str
    pic: str
    price: Optional[float] = None
    price_usd: Optional[float] = None
    compare_at_price: Optional[float] = None
    compare_at_price_usd: Optional[float] = None
    sale_ends_at: Optional[datetime] = None
    material: Optional[str] = None
    gender: Optional[str] = None
    tags: List[str] = []
    sold_count: int = 0
    customizations: List[Customization] = []
    name_ar: Optional[str] = None
    desc_ar: Optional[str] = None
    category: str
    pics: List[str] = []
    variants: List[Variant] = []
    size: Optional[str] = None
    subtitle: Optional[str] = None
    subtitle_ar: Optional[str] = None
    sku: Optional[str] = None
    sections: List[Section] = []
    related_ids: List[str] = []
    badge: Optional[str] = None
    in_stock: bool
    stock: Optional[int] = None
    featured: bool
    created_at: datetime


def product_out(p: Product) -> ProductOut:
    data = p.model_dump(exclude={"id", "is_active", "is_sample", "revision_id"})
    data["price"], data["price_usd"], data["compare_at_price"], data["compare_at_price_usd"] = p.current_prices()
    return ProductOut(id=str(p.id), **data)


def category_out(c: Category) -> CategoryOut:
    return CategoryOut(**c.model_dump(include={"slug", "name", "name_ar", "group", "image"}))
