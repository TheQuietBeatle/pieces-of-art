from datetime import datetime, timezone
from typing import Dict, List, Literal, Optional

from beanie import Document, Indexed
from pydantic import BaseModel, Field

OrderStatus = Literal["new", "confirmed", "shipped", "delivered", "cancelled"]


def now():
    return datetime.now(timezone.utc)


class Customer(BaseModel):
    name: str
    phone: str
    email: Optional[str] = None
    address: str
    city: Optional[str] = None
    country: Optional[str] = None
    notes: Optional[str] = None


class OrderItem(BaseModel):
    product_id: str
    name: str  # copied at order time, so the order still reads right if the product changes
    pic: str = ""
    variant: Optional[str] = None
    qty: int
    price: float  # unit price in the order currency
    customization: Dict[str, str] = Field(default_factory=dict)  # e.g. {"name_on_necklace": "Mariam"}


class StatusChange(BaseModel):
    status: OrderStatus
    at: datetime = Field(default_factory=now)


class Order(Document):
    number: Indexed(int, unique=True)  # 1001, 1002, ... shown to the customer
    status: OrderStatus = "new"
    customer: Customer
    items: List[OrderItem]
    subtotal: float
    discount: float = 0
    discount_label: Optional[str] = None  # e.g. "Buy 2 get 1" or "Promo WELCOME10"
    promo_code: Optional[str] = None
    shipping: float = 0
    total: float
    currency: Literal["EGP", "USD"] = "EGP"
    payment: str = "cod"  # cod | instapay | card ...
    history: List[StatusChange] = Field(default_factory=list)
    created_at: datetime = Field(default_factory=now)
    updated_at: datetime = Field(default_factory=now)

    class Settings:
        name = "orders"


class Counter(Document):
    """Running numbers, e.g. the next order number."""

    key: Indexed(str, unique=True)
    value: int = 0

    class Settings:
        name = "counters"
