r"""One-time update with the client's answers of 29 Nov 2026. Safe to run more than once.

    venv\Scripts\python apply_client_answers.py            (shows what it would change)
    venv\Scripts\python apply_client_answers.py --apply    (changes the database and products.csv)

- Renames the 4 products that used brand names.
- Sets USD prices per type (perfume 20, necklace 5, bracelet 4, ring 2.5, earrings 3, keychains 10/15/15/30,
  name necklace 15, 4-faces bar necklace 20). Sets have no USD price yet.
- Set of 5 bracelets: 400 instead of 450 until 1 Jan 2027.
- Buy 2 get 1 free (cheapest free) until 1 Jan 2027, not on perfumes or the keychains.
- Shop WhatsApp, Instagram, payment = cash on delivery + InstaPay, shipping confirmed by location.
A backup of all products is saved first (products-backup-<date>.json).
"""
import asyncio
import csv
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

from app.core.db import close_db, connect_db
from app.models import Offer, Product
from app.services.pricing import get_settings

APPLY = "--apply" in sys.argv
HERE = Path(__file__).parent
END = datetime(2026, 12, 31, 22, 0, tzinfo=timezone.utc)  # end of 1 Jan 2027, Cairo time (UTC+2)

RENAMES = {
    "LV Bracelet Gold": "Monogram Bracelet Gold",
    "Tiffany Bracelet Gold": "Classic Tag Bracelet Gold",
    "Cartier Gold Bangle with Shiny Stone": "Gold Screw Bangle with Shiny Stone",
    "Hermes H Necklace Gold": "Letter H Necklace Gold",
}
PERFUME_CATEGORIES = ["men", "women", "perfumes-women", "hair-mists", "mini-travel", "perfume-sets"]
USD_BY_CATEGORY = {
    **{c: 20 for c in PERFUME_CATEGORIES},
    "necklaces": 5, "bracelets": 4, "rings": 2.5, "earrings": 3,
    "custom-name-necklaces": 15,
}
USD_BY_NAME = {
    "Car Sign Customizable Keychain": 10,
    "Car Sign Customizable Keychain with Back Message": 15,
    "Photo Customized Keychain": 15,
    "Photo Customized Keychain with Back Message": 30,
    "4 Faces Bar Customized Necklace": 20,
}
# Buy 2 get 1 is not on perfumes or the custom keychains
NO_OFFER_CATEGORIES = PERFUME_CATEGORIES + ["custom-keychains"]
SET_OF_5 = "Set of 5 Gold Bracelets"


async def main():
    await connect_db()
    try:
        prods = await Product.find_all().to_list()
        if APPLY:
            out = HERE / f"products-backup-{datetime.now():%Y%m%d-%H%M%S}.json"
            out.write_text(json.dumps([p.model_dump(mode="json") for p in prods], ensure_ascii=False, indent=1),
                           encoding="utf-8")
            print(f"Backup: {out.name} ({len(prods)} products)")
        changes = []
        by_name = {p.name: p for p in prods}
        for old, new in RENAMES.items():
            p = by_name.get(old)
            if p:
                changes.append(f"rename '{old}' -> '{new}'")
                p.name = new
                p.tags = [t for t in p.tags if t not in {"lv", "tiffany", "cartier", "hermes"}]
        for p in prods:
            usd = USD_BY_NAME.get(p.name, USD_BY_CATEGORY.get(p.category))
            if usd is not None and p.price_usd != usd:
                changes.append(f"'{p.name}': USD {p.price_usd} -> {usd}")
                p.price_usd = usd
            if p.name == SET_OF_5:
                p.price, p.compare_at_price, p.compare_at_price_usd, p.sale_ends_at = 400, 450, None, END
                p.badge = p.badge or "Offer"
                changes.append(f"'{p.name}': 400 (was 450) until 1 Jan 2027")
        for c in changes:
            print("  " + c)
        if not APPLY:
            print("Nothing changed. Run with --apply.")
            return
        for p in prods:
            await p.save()

        offer = await Offer.find_one(Offer.name == "Buy 2 get 1 free")
        offer = offer or Offer(name="Buy 2 get 1 free")
        offer.name_ar, offer.kind, offer.buy_qty, offer.free_qty = "اشتري 2 والثالثة مجانًا", "buy_x_get_y", 2, 1
        offer.scope, offer.exclude_categories, offer.exclude_product_ids = "all", NO_OFFER_CATEGORIES, []
        offer.ends_at, offer.active, offer.badge = END, True, "Buy 2 get 1"
        await offer.save()
        print("Offer 'Buy 2 get 1 free' ready (until 1 Jan 2027, not on perfumes or keychains)")

        s = await get_settings()
        s.whatsapp_number = s.whatsapp_number or "201206860607"
        s.instagram = s.instagram or "https://www.instagram.com/pieces._of_.art/"
        s.payment_methods = ["cod", "instapay"]
        await s.save()
        print("Shop settings: WhatsApp, Instagram, payment methods set")

        path = HERE / "products.csv"
        if path.exists():
            with open(path, encoding="utf-8-sig", newline="") as f:
                r = csv.DictReader(f)
                cols, rows = r.fieldnames, list(r)
            for row in rows:
                new = RENAMES.get(row["name"])
                if new:
                    row["name"] = new
                    if "slug" in row:
                        row["slug"] = "-".join("".join(ch if ch.isalnum() else " " for ch in new.lower()).split())
                usd = USD_BY_NAME.get(row["name"], USD_BY_CATEGORY.get(row.get("category", "")))
                if usd is not None and "price_usd" in row:
                    row["price_usd"] = f"{usd:g}"
                if row["name"] == SET_OF_5:
                    row["price"], row["compare_at_price"] = "400", "450"
            with open(path, "w", encoding="utf-8-sig", newline="") as f:
                w = csv.DictWriter(f, cols)
                w.writeheader()
                w.writerows(rows)
            print("products.csv updated to match")
    finally:
        await close_db()


if __name__ == "__main__":
    asyncio.run(main())
