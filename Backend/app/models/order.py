from datetime import datetime, timedelta, timezone
from typing import Dict, List, Literal, Optional

from beanie import Document, Indexed
from pymongo import ASCENDING, IndexModel
from pydantic import BaseModel, Field

# new = "Pending". "shipped" is kept for old orders (shown as "Out for delivery").
OrderStatus = Literal["new", "confirmed", "preparing", "picked_up", "out_for_delivery", "shipped",
                      "delivered", "cancelled", "rejected"]
CLOSED_STATUSES = {"cancelled", "rejected"}  # stock and promo uses are given back in these
PaymentStatus = Literal["pending", "paid", "not_received"]
REJECTED_KEEP = timedelta(days=2)  # how long a rejected order stays before it is erased
# Each piece is checked on its own before the order is confirmed.
ItemState = Literal["pending", "confirmed", "unavailable"]
RejectReason = Literal["Out of stock", "Payment not received", "Invalid address", "Customer request", "Other"]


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
    # Set by the admin per piece. "unavailable" pieces are left out of the totals and their stock is given back.
    state: ItemState = "pending"


class Discount(BaseModel):
    kind: str  # "offer" | "promo"
    label: str
    amount: float


class StatusChange(BaseModel):
    status: OrderStatus
    at: datetime = Field(default_factory=now)
    by: str = "System"  # "System" | "Customer" | "Youanna" (admin)
    note: Optional[str] = None
    reason: Optional[str] = None
    tracking_number: Optional[str] = None


class OrderNote(BaseModel):
    """Internal admin note, never emailed."""

    text: str
    at: datetime = Field(default_factory=now)
    by: str = "Youanna"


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
    payment_status: PaymentStatus = "pending"
    payment_ref: Optional[str] = None
    payment_proof: Optional[str] = None  # url of a payment screenshot
    reject_reason: Optional[str] = None
    reject_message: Optional[str] = None  # shown to the customer in the email
    rejected_at: Optional[datetime] = None
    # Rejected orders are erased automatically 2 days after rejection (MongoDB TTL index below).
    # Cleared when the order is reopened.
    purge_at: Optional[datetime] = None
    tracking_number: Optional[str] = None
    notes: List[OrderNote] = Field(default_factory=list)
    history: List[StatusChange] = Field(default_factory=list)
    created_at: datetime = Field(default_factory=now)
    updated_at: datetime = Field(default_factory=now)
    # Bumped by every admin change. A change only goes through if nobody else changed the order
    # since it was loaded (stops a double click or two open tabs from returning stock twice).
    version: int = 0

    class Settings:
        name = "orders"
        indexes = [IndexModel([("purge_at", ASCENDING)], name="purge_rejected", expireAfterSeconds=0)]


class Counter(Document):
    """Running numbers, e.g. the next order number."""

    key: Indexed(str, unique=True)
    value: int = 0

    class Settings:
        name = "counters"
