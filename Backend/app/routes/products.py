import re
from typing import List, Optional

from beanie import PydanticObjectId
from fastapi import APIRouter, HTTPException, Query

from app.models import Category, Product
from app.routes.schemas import ProductOut, product_out

router = APIRouter(prefix="/api/products", tags=["products"])


@router.get("", response_model=List[ProductOut])
async def list_products(
    category: Optional[str] = Query(None, description="Category slug, e.g. rings"),
    group: Optional[str] = Query(None, description="jewelry or perfumes"),
    featured: Optional[bool] = None,
    gender: Optional[str] = Query(None, description="women, men or unisex"),
    material: Optional[str] = Query(None, description="e.g. stainless steel"),
    sort: str = Query("newest", description="newest, price_asc, price_desc, best_selling"),
    q: Optional[str] = Query(None, description="Search in name"),
    tag: Optional[str] = Query(None, description="Only products with this tag"),
    limit: int = Query(50, ge=1, le=200),
    skip: int = Query(0, ge=0),
):
    filters = {"is_active": True}
    if category:
        filters["category"] = category
    elif group:
        slugs = [c.slug for c in await Category.find(Category.group == group).to_list()]
        filters["category"] = {"$in": slugs}
    if featured is not None:
        filters["featured"] = featured
    if gender:
        filters["gender"] = gender
    if material:
        filters["material"] = {"$regex": material, "$options": "i"}
    if tag:
        filters["tags"] = tag.strip().lower()
    if q and q.strip():
        term = {"$regex": re.escape(q.strip()), "$options": "i"}  # escaped: typed text, not a pattern
        filters["$or"] = [{"name": term}, {"name_ar": term}]
    order = {
        "newest": ["-created_at"],
        "price_asc": ["+price", "-created_at"],
        "price_desc": ["-price", "-created_at"],
        "best_selling": ["-sold_count", "-created_at"],
    }.get(sort, ["-created_at"])
    items = await Product.find(filters).sort(*order).skip(skip).limit(limit).to_list()
    return [product_out(p) for p in items]


async def _load(product_id: str) -> Product:
    try:
        oid = PydanticObjectId(product_id)
    except Exception:
        raise HTTPException(404, "Product not found")
    product = await Product.get(oid)
    if not product or not product.is_active:
        raise HTTPException(404, "Product not found")
    return product


@router.get("/{product_id}/related", response_model=List[ProductOut])
async def related_products(product_id: str, limit: int = Query(4, ge=1, le=20)):
    """'You may also like': the admin's picks (related_ids) first, then by shared tags, category, gender."""
    base = await _load(product_id)
    tags = set(base.tags)
    others = await Product.find({"is_active": True, "_id": {"$ne": base.id}}).to_list()

    def score(p: Product):
        shared = len(tags & set(p.tags))
        same_cat = p.category == base.category
        same_gender = bool(base.gender) and p.gender in {base.gender, "unisex"}
        return (shared * 3 + same_cat * 2 + same_gender, p.in_stock, p.sold_count)

    ranked = sorted(others, key=score, reverse=True)
    picked = {str(p.id): p for p in others if str(p.id) in base.related_ids}
    first = [picked[i] for i in base.related_ids if i in picked]
    ranked = first + [p for p in ranked if str(p.id) not in picked]
    return [product_out(p) for p in ranked[:limit]]


@router.get("/{product_id}", response_model=ProductOut)
async def get_product(product_id: str):
    return product_out(await _load(product_id))
