"""Stock and promo-code counters, changed with single atomic MongoDB updates.

Why: reading a product, changing `stock` in Python and saving the whole document lets two
checkouts that arrive together both see "1 left" and both sell it, and a save can also wipe
out a change another request made in between. Every update here checks and changes the
number in one MongoDB operation, so only one of two racing requests can take the last piece
(or the last use of a promo code).
"""
from typing import Iterable, List, Optional

from beanie import PydanticObjectId
from fastapi import HTTPException

from app.models import Order, OrderItem, Product, PromoCode


def collection(model):
    getter = getattr(model, "get_pymongo_collection", None) or model.get_motor_collection  # Beanie 2.x / 1.x
    return getter()


def _oid(product_id: str) -> Optional[PydanticObjectId]:
    try:
        return PydanticObjectId(product_id)
    except Exception:
        return None


def _label(it: OrderItem) -> str:
    return it.name + (f" ({it.variant})" if it.variant else "")


def _short_msg(it: OrderItem, left: int) -> str:
    return f"'{_label(it)}' is sold out" if left <= 0 else f"Only {left} left of '{_label(it)}'"


async def _take(it: OrderItem) -> Optional[str]:
    """Take `qty` pieces of one line. Returns an error message when there isn't enough stock."""
    oid = _oid(it.product_id)
    if oid is None:
        return None
    col = collection(Product)
    if it.variant is not None:
        # stock counted per option (gold / silver ...)
        r = await col.update_one(
            {"_id": oid, "variants": {"$elemMatch": {"name": it.variant, "stock": {"$gte": it.qty}}}},
            {"$inc": {"variants.$.stock": -it.qty, "sold_count": it.qty}},
        )
        if r.matched_count:
            return None
        doc = await col.find_one({"_id": oid}, {"variants": 1})
        tracked = [v for v in (doc or {}).get("variants", []) if v.get("name") == it.variant and v.get("stock") is not None]
        if tracked:
            return _short_msg(it, tracked[0]["stock"])
    # stock counted for the whole product
    r = await col.update_one({"_id": oid, "stock": {"$gte": it.qty}},
                             {"$inc": {"stock": -it.qty, "sold_count": it.qty}})
    if r.matched_count:
        return None
    doc = await col.find_one({"_id": oid}, {"stock": 1})
    if doc is None:
        return None  # product was deleted; the order keeps its own copy
    if doc.get("stock") is None:  # stock not tracked: only count the sale
        await col.update_one({"_id": oid}, {"$inc": {"sold_count": it.qty}})
        return None
    return _short_msg(it, doc["stock"])


async def _give_back(it: OrderItem):
    oid = _oid(it.product_id)
    if oid is None:
        return
    col = collection(Product)
    done = False
    if it.variant is not None:
        r = await col.update_one(
            {"_id": oid, "variants": {"$elemMatch": {"name": it.variant, "stock": {"$ne": None}}}},
            {"$inc": {"variants.$.stock": it.qty, "sold_count": -it.qty}},
        )
        done = bool(r.matched_count)
    if not done:
        r = await col.update_one({"_id": oid, "stock": {"$ne": None}},
                                 {"$inc": {"stock": it.qty, "sold_count": -it.qty}})
        if not r.matched_count:
            await col.update_one({"_id": oid}, {"$inc": {"sold_count": -it.qty}})
    await col.update_one({"_id": oid, "sold_count": {"$lt": 0}}, {"$set": {"sold_count": 0}})


async def reserve(items: Iterable[OrderItem], hint: str = ". Please update your bag and try again."):
    """Take stock for every line, or for none: if one line is short, what was taken is put back
    and a 409 explains which piece ran out."""
    taken: List[OrderItem] = []
    for it in items:
        err = await _take(it)
        if err:
            await release(taken)
            raise HTTPException(409, err + hint)
        taken.append(it)


async def release(items: Iterable[OrderItem]):
    for it in items:
        await _give_back(it)


def active_items(order: Order) -> List[OrderItem]:
    """Pieces that hold stock (unavailable pieces already gave theirs back)."""
    return [i for i in order.items if i.state != "unavailable"]


def uses_promo(order: Order) -> bool:
    return bool(order.promo_code and any(d.kind == "promo" for d in order.discounts))


async def claim_promo(code: str) -> bool:
    """Count one use, only while the code still has uses left. False = used up (or deleted)."""
    r = await collection(PromoCode).update_one(
        {"code": code, "$or": [{"max_uses": None}, {"$expr": {"$lt": ["$used_count", "$max_uses"]}}]},
        {"$inc": {"used_count": 1}},
    )
    return bool(r.matched_count)


async def unclaim_promo(code: str):
    await collection(PromoCode).update_one({"code": code, "used_count": {"$gt": 0}}, {"$inc": {"used_count": -1}})


async def count_promo_again(code: str):
    """Reopening an order: the admin decided, so it counts even past max_uses."""
    await collection(PromoCode).update_one({"code": code}, {"$inc": {"used_count": 1}})
