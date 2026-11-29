from typing import Literal, Optional

from beanie import Document, Indexed


class Category(Document):
    slug: Indexed(str, unique=True)  # e.g. "rings", "mini-travel"
    name: str  # English
    name_ar: Optional[str] = None
    group: Literal["jewelry", "perfumes", "custom"]
    image: Optional[str] = None
    order: int = 0

    class Settings:
        name = "categories"
