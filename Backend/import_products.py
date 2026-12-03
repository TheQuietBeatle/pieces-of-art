r"""Import (or update) products from a spreadsheet: products.xlsx or products.csv.

Run from the Backend folder:
    venv\Scripts\python import_products.py products.xlsx
    venv\Scripts\python import_products.py products.csv --remove-samples

Columns (only name and price are required; see products_template.csv):
    name, name_ar, desc, desc_ar, price, price_usd, compare_at_price,
    compare_at_price_usd, material, gender, tags, category, pic, pics, variants,
    customization, size, badge, stock, in_stock, featured
  - price      EGP. price_usd is set separately (not converted).
               Leave price empty if it isn't decided yet ("price on request").
  - category   one of: bracelets, necklaces, rings, earrings, men, women,
               mini-travel, perfume-sets, accessories-sets
  - pic        a web link, OR just a file name placed in Backend\images
  - pics       extra photos, separated by |
  - variants   e.g.  silver|gold   or with stock  silver:5|gold:3
               add a photo per option with @   silver@star-silver.jpg|gold:3@star-gold.jpg
  - stock      number in stock (empty = not counted; keeps existing DB stock if blank)
  - in_stock / featured   yes or no
  - compare_at_price       old EGP price, shown crossed out (e.g. 450 when on offer for 400)
  - material               e.g. Stainless steel
  - gender                 women, men or unisex
  - tags                   words for "you may also like", separated by |  e.g. gold|layered|gift
  - customization          what the customer fills in, separated by |
                           text:Name on necklace   or   image:Upload your photo
A row whose name already exists updates that product instead of adding a copy.
For an existing product, an EMPTY cell in these columns keeps what the database already has
(so changes made in the admin page aren't wiped): price_usd, compare_at_price(_usd), name_ar,
desc_ar, material, gender, tags, size, badge, stock, customization.
"""
import asyncio
import csv
import sys
from pathlib import Path

from app.core.db import close_db, connect_db
from app.models import Category, Customization, Product, Variant

KEEP_IF_EMPTY = ("price_usd", "compare_at_price", "compare_at_price_usd", "name_ar", "desc_ar", "material",
                 "gender", "tags", "size", "badge", "stock", "customizations")
YES = {"yes", "y", "true", "1", "نعم"}


def read_rows(path: Path):
    if path.suffix.lower() in {".xlsx", ".xlsm"}:
        from openpyxl import load_workbook

        ws = load_workbook(path, read_only=True, data_only=True).active
        rows = list(ws.iter_rows(values_only=True))
        header = [str(h or "").strip().lower() for h in rows[0]]
        return [dict(zip(header, r)) for r in rows[1:]]
    # utf-8-sig handles Excel's "CSV UTF-8" (keeps Arabic text intact)
    with open(path, encoding="utf-8-sig", newline="") as f:
        return [{(k or "").strip().lower(): v for k, v in r.items()} for r in csv.DictReader(f)]


FRONT_IMAGES = Path(__file__).resolve().parent.parent / "frontend" / "public" / "images"
API_IMAGES = Path(__file__).resolve().parent / "images"


def file_ok(pic):
    if not pic:
        return False
    if pic.startswith("/images/"):
        return (FRONT_IMAGES / pic[len("/images/"):]).is_file()
    if pic.startswith("/api/images/"):
        return (API_IMAGES / pic[len("/api/images/"):]).is_file()
    return pic.startswith(("http://", "https://"))


def keep_working(new, old):
    """Keep the current photo if the new one's file isn't there yet."""
    return old if (old and file_ok(old) and not file_ok(new)) else new


def text(v):
    return "" if v is None else str(v).strip()


def num(v):
    s = text(v).replace(",", "")
    return float(s) if s else None


def photo(v):
    s = text(v)
    if not s or s.startswith(("http://", "https://", "/")):
        return s
    return f"/api/images/{s}"


def variants(v):
    out = []
    for part in filter(None, (p.strip() for p in text(v).split("|"))):
        part, _, pic = part.partition("@")
        name, _, stock = part.partition(":")
        out.append(
            Variant(
                name=name.strip().lower(),
                stock=int(stock) if stock.strip() else None,
                pic=photo(pic) or None,
            )
        )
    return out


def gender(v, n):
    g = text(v).lower()
    if g in {"women", "men", "unisex"}:
        return g
    if g:
        print(f"Row {n}: gender '{g}' ignored (use women, men or unisex).")
    return None


def customizations(v):
    out = []
    for part in filter(None, (p.strip() for p in text(v).split("|"))):
        kind, _, label = part.partition(":")
        kind = kind.strip().lower()
        if kind not in {"text", "image"} or not label.strip():
            print(f"  customization '{part}' ignored (use text:Label or image:Label)")
            continue
        key = "photo" if kind == "image" else re_key(label)
        out.append(Customization(key=key, type=kind, label=label.strip(), max_length=30 if kind == "text" else None))
    return out


def re_key(label):
    return "_".join(w for w in "".join(c.lower() if c.isalnum() else " " for c in label).split()) or "text"


async def main():
    if len(sys.argv) < 2:
        print(__doc__)
        return
    path = Path(sys.argv[1])
    images_dir = Path(__file__).parent / "images"
    await connect_db()
    try:
        if "--remove-samples" in sys.argv:
            await Product.find(Product.is_sample == True).delete()  # noqa: E712
            print("Removed sample products.")

        known = {c.slug for c in await Category.find_all().to_list()}
        added = updated = 0
        for n, row in enumerate(read_rows(path), start=2):
            name = text(row.get("name"))
            if not name:
                continue
            price = num(row.get("price"))
            if price is None:
                print(f"Row {n}: '{name}' has no price yet (shown as price on request).")
            category = text(row.get("category")).lower() or "uncategorized"
            if known and category not in known:
                print(f"Row {n}: '{name}' has unknown category '{category}' (saved anyway).")
            pic = photo(row.get("pic"))
            if pic.startswith("/api/images/") and not (images_dir / pic.rsplit("/", 1)[1]).exists():
                print(f"Row {n}: photo '{pic.rsplit('/', 1)[1]}' not found in Backend\\images.")

            data = dict(
                name=name,
                name_ar=text(row.get("name_ar")) or None,
                desc=text(row.get("desc")),
                desc_ar=text(row.get("desc_ar")) or None,
                price=price,
                price_usd=num(row.get("price_usd")),
                compare_at_price=num(row.get("compare_at_price")),
                compare_at_price_usd=num(row.get("compare_at_price_usd")),
                material=text(row.get("material")) or None,
                gender=gender(row.get("gender"), n),
                tags=sorted({t.strip().lower() for t in text(row.get("tags")).split("|") if t.strip()}),
                customizations=customizations(row.get("customization")),
                category=category,
                pic=pic,
                pics=[photo(p) for p in text(row.get("pics")).split("|") if p.strip()],
                variants=variants(row.get("variants")),
                size=text(row.get("size")) or None,
                badge=text(row.get("badge")) or None,
                in_stock=text(row.get("in_stock")).lower() in YES if text(row.get("in_stock")) else True,
                stock=int(num(row.get("stock"))) if num(row.get("stock")) is not None else None,
                featured=text(row.get("featured")).lower() in YES,
                is_sample=False,
            )
            existing = await Product.find_one(Product.name == name)
            if existing:
                data["pic"] = keep_working(data["pic"], existing.pic)
                old_v = {v.name: v.pic for v in existing.variants}
                for v in data["variants"]:
                    v.pic = keep_working(v.pic, old_v.get(v.name))
                if not any(file_ok(x) for x in data["pics"]) and any(file_ok(x) for x in existing.pics):
                    data["pics"] = existing.pics
                for k in KEEP_IF_EMPTY:
                    if data.get(k) in (None, "", []):
                        data.pop(k, None)
                for k, v in data.items():
                    setattr(existing, k, v)
                await existing.save()
                updated += 1
            else:
                await Product(**data).insert()
                added += 1
        print(f"Done. Added {added}, updated {updated}.")
    finally:
        await close_db()


if __name__ == "__main__":
    asyncio.run(main())
