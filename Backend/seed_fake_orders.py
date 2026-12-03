r"""Insert realistic fake orders to test the admin dashboard, order list, filters, stats, and order detail view.

Run from the Backend folder:
    venv\Scripts\python seed_fake_orders.py
Delete the fake orders later:
    venv\Scripts\python seed_fake_orders.py --remove
"""
import asyncio
import sys
from datetime import datetime, timedelta, timezone

from app.core.db import close_db, connect_db
from app.models import Customer, Order, OrderItem, Product
from app.models.order import Discount, StatusChange
from app.routes.orders import adjust_stock, next_number

TEST_TAG = "[TEST ORDER]"


def ago(days: float = 0, hours: float = 0, minutes: float = 0) -> datetime:
    return datetime.now(timezone.utc) - timedelta(days=days, hours=hours, minutes=minutes)


def make_history(statuses_with_times):
    return [StatusChange(status=st, at=ts) for st, ts in statuses_with_times]


def build_specs():
    return [
        {
            "status": "delivered",
            "currency": "EGP",
            "payment": "cod",
            "shipping": 60.0,
            "created_at": ago(days=6),
            "updated_at": ago(days=2),
            "history": make_history([
                ("new", ago(days=6)),
                ("confirmed", ago(days=5)),
                ("shipped", ago(days=4)),
                ("delivered", ago(days=2)),
            ]),
            "customer": Customer(
                name="Mariam Mansour",
                phone="01012345678",
                email="mariam.mansour@example.com",
                address="14 El-Gezira St, Zamalek",
                city="Cairo",
                country="Egypt",
                notes=f"{TEST_TAG} Delivered EGP order with Buy 2 get 1 free offer",
            ),
            "lines": [
                {"name": "Set of 5 Gold Bracelets", "qty": 1},
                {"name": "Star Drop Necklace", "variant": "gold", "qty": 2},
            ],
            "discounts": [
                Discount(kind="offer", label="Buy 2 get 1 free", amount=150.0),
            ],
            "line_discounts": {1: 150.0},
        },
        {
            "status": "shipped",
            "currency": "EGP",
            "payment": "instapay",
            "shipping": 0.0,
            "promo_code": "WELCOME10",
            "created_at": ago(days=3),
            "updated_at": ago(days=1),
            "history": make_history([
                ("new", ago(days=3)),
                ("confirmed", ago(days=2)),
                ("shipped", ago(days=1)),
            ]),
            "customer": Customer(
                name="Nourhan Adel",
                phone="01198765432",
                email="nourhan@example.com",
                address="28 Syria St, Mohandessin",
                city="Giza",
                country="Egypt",
                notes=f"{TEST_TAG} Shipped EGP order with offer + promo + free shipping",
            ),
            "lines": [
                {"name": "Gold Thick Sun Bangle", "qty": 1},
                {"name": "Mazmour 91 Bangle", "variant": "silver", "qty": 1},
                {"name": "Square Earrings Gold", "variant": "turquoise", "qty": 1},
                {"name": "Half-Butterfly Earrings", "variant": "pink", "qty": 1},
            ],
            "discounts": [
                Discount(kind="offer", label="Buy 2 get 1 free", amount=100.0),
                Discount(kind="promo", label="Code WELCOME10", amount=37.0),
            ],
            "line_discounts": {2: 100.0},
        },
        {
            "status": "confirmed",
            "currency": "USD",
            "payment": "instapay",
            "shipping": 10.0,
            "created_at": ago(days=2),
            "updated_at": ago(days=1),
            "history": make_history([
                ("new", ago(days=2)),
                ("confirmed", ago(days=1)),
            ]),
            "customer": Customer(
                name="Sarah Jenkins",
                phone="+12025550143",
                email="sarah.j@example.com",
                address="412 Mercer St, Apt 4B",
                city="New York",
                country="United States",
                notes=f"{TEST_TAG} Confirmed USD international order with custom text & perfumes",
            ),
            "lines": [
                {
                    "name": "Custom Name Necklace",
                    "variant": "gold",
                    "qty": 1,
                    "customization": {"name_on_necklace": "Sarah"},
                },
                {"name": "YSL Libre Intense", "qty": 1},
                {"name": "Carolina Herrera Bad Boy", "qty": 1},
            ],
            "discounts": [],
            "line_discounts": {},
        },
        {
            "status": "cancelled",
            "currency": "EGP",
            "payment": "cod",
            "shipping": None,
            "created_at": ago(days=2),
            "updated_at": ago(days=1),
            "history": make_history([
                ("new", ago(days=2)),
                ("cancelled", ago(days=1)),
            ]),
            "customer": Customer(
                name="Omar Tarek",
                phone="01234567890",
                email=None,
                address="88 El-Horreya Rd, Roushdy",
                city="Alexandria",
                country="Egypt",
                notes=f"{TEST_TAG} Cancelled order (should not count in revenue or best sellers)",
            ),
            "lines": [
                {"name": "Drip Necklace", "qty": 2},
            ],
            "discounts": [],
            "line_discounts": {},
        },
        {
            "status": "confirmed",
            "currency": "EGP",
            "payment": "cod",
            "shipping": 50.0,
            "created_at": ago(hours=3),
            "updated_at": ago(hours=2),
            "history": make_history([
                ("new", ago(hours=3)),
                ("confirmed", ago(hours=2)),
            ]),
            "customer": Customer(
                name="Hana El-Sayed",
                phone="01055544332",
                email="hana.elsayed@example.com",
                address="19 Makram Ebeid St, Nasr City",
                city="Cairo",
                country="Egypt",
                notes=f"{TEST_TAG} Today confirmed EGP COD order",
            ),
            "lines": [
                {"name": "Ayat Al Kursi Bangle", "variant": "black", "qty": 1},
                {"name": "Star Drop Necklace", "variant": "silver", "qty": 1},
            ],
            "discounts": [],
            "line_discounts": {},
        },
        {
            "status": "new",
            "currency": "EGP",
            "payment": "instapay",
            "shipping": None,
            "created_at": ago(hours=1),
            "updated_at": ago(hours=1),
            "history": make_history([
                ("new", ago(hours=1)),
            ]),
            "customer": Customer(
                name="Youssef Karim",
                phone="01511223344",
                email="youssef.k@example.com",
                address="5 Road 9, Maadi",
                city="Cairo",
                country="Egypt",
                notes=f"{TEST_TAG} New order with image & text customizations and shipping TBD",
            ),
            "lines": [
                {
                    "name": "Photo Custom Keychain",
                    "qty": 1,
                    "fallback_price": 120.0,
                    "customization": {"photo": "/images/photo-keychain.jpg"},
                },
                {
                    "name": "Car Sign Keychain",
                    "qty": 1,
                    "fallback_price": 100.0,
                    "customization": {"car_brand_sign": "Mercedes-Benz"},
                },
                {"name": "Gold Bow Necklace and Bracelet Set", "qty": 1},
            ],
            "discounts": [],
            "line_discounts": {},
        },
        {
            "status": "new",
            "currency": "EGP",
            "payment": "cod",
            "shipping": 0.0,
            "created_at": ago(minutes=20),
            "updated_at": ago(minutes=20),
            "history": make_history([
                ("new", ago(minutes=20)),
            ]),
            "customer": Customer(
                name="Salma Hassan",
                phone="01099887766",
                email="salma.hassan@example.com",
                address="32 Al-Thawra St, Heliopolis",
                city="Cairo",
                country="Egypt",
                notes=f"{TEST_TAG} New EGP order with 2x Buy 2 get 1 free",
            ),
            "lines": [
                {"name": "Butterfly Necklace", "variant": "gold", "qty": 1},
                {"name": "Luxury Necklace", "variant": "silver", "qty": 1},
                {"name": "Heart Earrings Gold", "qty": 1},
                {"name": "Mini Heart Earrings Gold", "qty": 1},
                {"name": "Star Drop Necklace", "variant": "gold", "qty": 2},
            ],
            "discounts": [
                Discount(kind="offer", label="Buy 2 get 1 free", amount=200.0),
            ],
            "line_discounts": {2: 100.0, 3: 100.0},
        },
        {
            "status": "new",
            "currency": "USD",
            "payment": "instapay",
            "shipping": 15.0,
            "created_at": ago(minutes=5),
            "updated_at": ago(minutes=5),
            "history": make_history([
                ("new", ago(minutes=5)),
            ]),
            "customer": Customer(
                name="Laila Mansour",
                phone="+447700900123",
                email="laila.uk@example.com",
                address="22 Baker Street",
                city="London",
                country="United Kingdom",
                notes=f"{TEST_TAG} New USD order today with custom text & Buy 2 get 1 free",
            ),
            "lines": [
                {
                    "name": "Custom Name Necklace",
                    "variant": "silver",
                    "qty": 2,
                    "customization": {"name_on_necklace": "Laila"},
                },
                {"name": "Star Drop Necklace", "variant": "silver", "qty": 1},
            ],
            "discounts": [
                Discount(kind="offer", label="Buy 2 get 1 free", amount=5.0),
            ],
            "line_discounts": {1: 5.0},
        },
    ]


async def remove_fake_orders():
    orders = await Order.find({"customer.notes": {"$regex": r"^\[TEST ORDER\]"}}).to_list()
    if not orders:
        print("No test orders found to remove.")
        return
    for order in orders:
        if order.status != "cancelled":
            await adjust_stock(order, +1)
        await order.delete()
    print(f"Removed {len(orders)} test order(s) and reverted sold counts/stock.")


async def insert_fake_orders(force: bool = False):
    existing = await Order.find({"customer.notes": {"$regex": r"^\[TEST ORDER\]"}}).count()
    if existing and not force:
        print(f"Found {existing} existing test order(s). Run with --remove first or --force to add more.")
        return

    all_products = await Product.find_all().to_list()
    by_name = {p.name: p for p in all_products}

    created = []
    for spec in build_specs():
        currency = spec["currency"]
        items = []
        line_discounts = spec.get("line_discounts", {})
        for idx, line in enumerate(spec["lines"]):
            product = by_name.get(line["name"])
            if not product:
                raise RuntimeError(f"Product not found in DB: {line['name']}")
            unit_price = (product.price_usd if currency == "USD" else product.price)
            if unit_price is None:
                unit_price = line.get("fallback_price", 0.0)
            pic = product.pic
            variant = line.get("variant")
            if variant and product.variants:
                for v in product.variants:
                    if v.name == variant and v.pic:
                        pic = v.pic
                        break
            items.append(
                OrderItem(
                    product_id=str(product.id),
                    name=product.name,
                    pic=pic,
                    variant=variant,
                    qty=line["qty"],
                    price=float(unit_price),
                    extras=0.0,
                    discount=float(line_discounts.get(idx, 0.0)),
                    customization=line.get("customization", {}),
                )
            )

        subtotal = round(sum(it.price * it.qty for it in items), 2)
        discounts = spec["discounts"]
        discount = round(min(sum(d.amount for d in discounts), subtotal), 2)
        shipping = spec["shipping"]
        total = round((subtotal - discount) + (shipping or 0.0), 2)

        order = Order(
            number=await next_number(),
            status=spec["status"],
            customer=spec["customer"],
            items=items,
            subtotal=subtotal,
            discount=discount,
            discount_label=" + ".join(d.label for d in discounts) or None,
            discounts=discounts,
            promo_code=spec.get("promo_code"),
            shipping=shipping,
            total=total,
            currency=currency,
            payment=spec["payment"],
            history=spec["history"],
            created_at=spec["created_at"],
            updated_at=spec["updated_at"],
        )
        await order.insert()
        if order.status != "cancelled":
            await adjust_stock(order, -1)
        created.append(order)

    print(f"Inserted {len(created)} fake test orders:")
    for o in created:
        print(f"  #{o.number} | {o.status:9} | {o.currency} {o.total:>6.2f} | {o.payment:8} | {o.customer.name}")


async def main():
    await connect_db()
    try:
        if "--remove" in sys.argv:
            await remove_fake_orders()
        else:
            await insert_fake_orders(force="--force" in sys.argv)
    finally:
        await close_db()


if __name__ == "__main__":
    asyncio.run(main())
