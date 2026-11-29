from typing import List, Optional

from fastapi import APIRouter

from app.models import Category
from app.routes.schemas import CategoryOut, category_out

router = APIRouter(prefix="/api/categories", tags=["categories"])


@router.get("", response_model=List[CategoryOut])
async def list_categories(group: Optional[str] = None):
    query = Category.find(Category.group == group) if group else Category.find_all()
    return [category_out(c) for c in await query.sort("+order").to_list()]
