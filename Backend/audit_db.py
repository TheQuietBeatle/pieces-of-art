r"""Check the database and (optionally) clean old photo links.

Run from the Backend folder:
    venv\Scripts\python audit_db.py          (report only, changes nothing)
    venv\Scripts\python audit_db.py --fix    (removes photo links that are web links or missing files)

A photo link is kept only if it is a local path whose file exists:
    /images/<file>      -> frontend\public\images\<file>
    /api/images/<file>  -> Backend\images\<file>
Category photos that get removed are replaced with the category photo from seed.py.
"""
import asyncio
import sys
from pathlib import Path

import app.core.db as dbmod
from app.core.config import settings
from app.core.db import close_db, connect_db
from app.models import Category, Product
from seed import CATEGORIES

BACKEND = Path(__file__).resolve().parent
FRONT_IMAGES = BACKEND.parent / "frontend" / "public" / "images"
API_IMAGES = BACKEND / "images"
FIX = "--fix" in sys.argv


def photo_ok(path):
    if not path:
        return True
    if path.startswith("/images/"):
        return (FRONT_IMAGES / path[len("/images/"):]).is_file()
    if path.startswith("/api/images/"):
        return (API_IMAGES / path[len("/api/images/"):]).is_file()
    return False  # web links (http...) and anything else


async def main():
    await connect_db()
    problems, changes = [], []
    try:
        db = dbmod._client[settings.MONGODB_DB]
        names = await db.list_collection_names()
        extra = sorted(set(names) - {"products", "categories"})
        print(f"Collections: {sorted(names)}")
        if extra:
            problems.append(f"Extra collections (left alone): {extra}")

        default_cat_img = {slug: img for slug, _, _, _, img in CATEGORIES}
        cats = await Category.find_all().sort("+order").to_list()
        slugs = {c.slug for c in cats}
        print(f"\nCategories ({len(cats)}):")
        for c in cats:
            ok = photo_ok(c.image)
            print(f"  {c.slug:22} {c.group:9} image={'OK' if ok else 'BAD'} {c.image if not ok else ''}")
            if not ok:
                new = default_cat_img.get(c.slug)
                new = new if new and photo_ok(new) else None
                changes.append(f"category {c.slug}: image -> {new}")
                if FIX:
                    c.image = new
                    await c.save()

        prods = await Product.find_all().to_list()
        print(f"\nProducts ({len(prods)}):")
        seen = {}
        for p in prods:
            seen.setdefault(p.name.lower(), []).append(str(p.id))
            notes = []
            if p.is_sample:
                notes.append("SAMPLE")
            if not p.is_active:
                notes.append("hidden")
            if p.category not in slugs:
                notes.append(f"unknown category '{p.category}'")
            if p.price is None:
                notes.append("no price")
            if p.compare_at_price is not None and p.price is not None and p.compare_at_price <= p.price:
                notes.append("old price not higher than price")
            if p.price_usd is None:
                notes.append("no USD")
            if not p.tags:
                notes.append("no tags")
            if not p.gender:
                notes.append("no gender")

            changed = False
            if not photo_ok(p.pic):
                changes.append(f"'{p.name}': main photo removed ({p.pic})")
                p.pic, changed = "", True
            good = [x for x in p.pics if photo_ok(x)]
            for x in set(p.pics) - set(good):
                changes.append(f"'{p.name}': extra photo removed ({x})")
            if len(good) != len(p.pics):
                p.pics, changed = good, True
            for v in p.variants:
                if v.pic and not photo_ok(v.pic):
                    changes.append(f"'{p.name}' {v.name}: option photo removed ({v.pic})")
                    v.pic, changed = None, True
            if not p.pic and p.pics:
                p.pic, p.pics = p.pics[0], p.pics[1:]
                changes.append(f"'{p.name}': first extra photo is now the main photo")
            if not p.pic and not p.pics:
                notes.append("NO PHOTO")
            if changed and FIX:
                await p.save()

            print(f"  {p.name[:38]:38} {p.category:22} price={p.price} pics={1 if p.pic else 0}+{len(p.pics)}"
                  + (f"  [{', '.join(notes)}]" if notes else ""))

        for name, ids in seen.items():
            if len(ids) > 1:
                problems.append(f"Duplicate product name '{name}': {ids}")

        print("\nProblems:" if problems else "\nNo structural problems.")
        for x in problems:
            print("  - " + x)
        if changes:
            print(f"\n{'Changed' if FIX else 'Would change (run with --fix)'}:")
            for x in changes:
                print("  - " + x)
        else:
            print("\nAll photo links are local and the files exist.")
    finally:
        await close_db()


if __name__ == "__main__":
    asyncio.run(main())
