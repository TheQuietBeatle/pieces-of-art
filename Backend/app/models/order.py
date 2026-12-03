from datetime import datetime, timezone
from typing import Dict, List, Literal, Optional

from beanie import Document, Indexed
from pydantic import BaseModel, Field

OrderStatus = Literal["new", "confirmed", "shipped", "delivered", "cancelled"]


def now():
    return datetime.now(timezone.utc)


class Customer(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    phone: str = Field(min_length=4, max_length=40)
    email: Optional[str] = Field(default=None, max_length=254)
    address: str = Field(min_length=1, max_length=300)
    city: Optional[str] = Field(default=None, max_length=100)
    country: Optional[str] = Field(default=None, max_length=100)
    notes: Optional[str] = Field(default=None, max_length=500)


class OrderItem(BaseModel):
    product_id: str
    name: str  # copied at order time, so the order still reads right if the product changes
    pic: str = ""
    variant: Optional[str] = None
    qty: int
    price: float  # unit price in the order currency, including extras
    extras: float = 0  # part of price that comes from paid customizations (e.g. back photo)
    discount: float = 0  # this line's share of offer discounts
    customization: Dict[str, str] = Field(default_factory=dict)  # e.g. {"name_on_necklace": "Mariam"}


class Discount(BaseModel):
    kind: str  # "offer" | "promo"
    label: str
    amount: float


class StatusChange(BaseModel):
    status: OrderStatus
    at: datetime = Field(default_factory=now)


class Order(Document):
    number: Indexed(int, unique=True)  # 1001, 1002, ... shown to the customer
    status: OrderStatus = "new"
    customer: Customer
    items: List[OrderItem]
    subtotal: float
    discount: float = 0  # total of all discounts
    discount_label: Optional[str] = None  # e.g. "Buy 2 get 1 free + WELCOME10"
    discounts: List[Discount] = Field(default_factory=list)
    promo_code: Optional[str] = None
    shipping: Optional[float] = None  # None = to be confirmed with the customer (by location)
    total: float  # without shipping when shipping is None
    currency: Literal["EGP", "USD"] = "EGP"
    payment: str = "cod"  # cod | instapay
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
