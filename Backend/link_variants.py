r"""Find versions of the same product (gold / silver / black, or stone colors) that were
saved as separate products, and merge each group into ONE product with options.

Run from the Backend folder:
    venv\Scripts\python link_variants.py            (shows what it would do, changes nothing)
    venv\Scripts\python link_variants.py --apply    (merges in the database AND in products.csv)

Two products are versions of each other when their names are the same apart from one
color word, they are in the same category and have the same price. Example:
    "Drop Necklace Gold" + "Drop Necklace Silver"  ->  "Drop Necklace" with options gold, silver
Each option keeps its own photo, so choosing Silver shows the silver photo.
Before --apply changes anything it saves every product to products-backup-<date>.json,
and products.csv to products.before-variants.csv.
"""
import asyncio
import csv
import re
import shutil
import sys
from collections import defaultdict
from pathlib import Path

from app.core.db import close_db, connect_db
from app.models import Product, Variant

COLORS = ["gold", "silver", "black", "rose", "pink", "red", "teal", "turquoise", "white", "blue", "green"]
ORDER = {c: i for i, c in enumerate(COLORS)}
APPLY = "--apply" in sys.argv
CSV_PATH = Path(__file__).parent / "products.csv"


def words(name):
    return re.findall(r"[a-z0-9]+", name.lower())


def colors_in(name):
    return {w for w in words(name) if w in ORDER}


def group_key(name, category):
    return (" ".join(w for w in words(name) if w not in ORDER), category)


def strip_word(name, word):
    out = re.sub(rf"\b{word}\b", "", name, count=1, flags=re.IGNORECASE)
    out = re.sub(r"\s{2,}", " ", out).strip(" -")
    return re.sub(r"\bwith with\b", "with", out)


def plan_groups(items, name_of, cat_of, price_of):
    """items -> list of (members, {member_index: color or None}, base_name)."""
    buckets = defaultdict(list)
    for it in items:
        buckets[group_key(name_of(it), cat_of(it))].append(it)
    plans, skipped = [], []
    for members in buckets.values():
        if len(members) < 2:
            continue
        sets = [colors_in(name_of(m)) for m in members]
        common = set.intersection(*sets)
        diffs = [s - common for s in sets]
        if any(len(d) > 1 for d in diffs) or len({frozenset(d) for d in diffs}) != len(diffs):
            skipped.append(([name_of(m) for m in members], "names differ by more than one color"))
            continue
        if len({price_of(m) for m in members}) > 1:
            skipped.append(([name_of(m) for m in members], "different prices"))
            continue
        color = {i: (next(iter(d)) if d else None) for i, d in enumerate(diffs)}
        ref = next(i for i in range(len(members)) if color[i])
        base = strip_word(name_of(members[ref]), color[ref])
        base = base[0].upper() + base[1:]
        plans.append((members, color, base))
    return plans, skipped


FRONT_IMAGES = Path(__file__).resolve().parent.parent / "frontend" / "public" / "images"


def file_exists(pic):
    return bool(pic) and pic.startswith("/images/") and (FRONT_IMAGES / pic[len("/images/"):]).is_file()


def best_pic(new, old):
    """Use the new photo unless only the old one exists on disk."""
    if old and not file_exists(new) and file_exists(old):
        return old
    return new or old


def merge_tags(tag_lists):
    """All tags, except a color tag that only some versions had (e.g. 'black')."""
    tag_lists = [t for t in tag_lists if t] or [[]]
    common = set.intersection(*map(set, tag_lists))
    return sorted({t for tags in tag_lists for t in tags if t not in ORDER or t in common})


def pick_main(members, color):
    """Prefer an already-merged product, then the gold one, then the first."""
    for i in range(len(members)):
        if color[i] is None:
            return i
    return min(range(len(members)), key=lambda i: ORDER.get(color[i], 99))


async def fix_db():
    prods = await Product.find(Product.is_active == True).to_list()  # noqa: E712
    plans, skipped = plan_groups(prods, lambda p: p.name, lambda p: p.category, lambda p: p.price)
    for members, color, base in plans:
        main_i = pick_main(members, color)
        main = members[main_i]
        options = sorted(
            [(color[i], m) for i, m in enumerate(members) if color[i]], key=lambda x: ORDER[x[0]]
        )
        old = {v.name: v for v in main.variants}
        variants = [
            Variant(name=c, stock=old[c].stock if c in old else None, pic=best_pic(m.pic, old[c].pic if c in old else None))
            for c, m in options
        ]
        print(f"  {base}: " + ", ".join(f"{c} <- '{m.name}'" for c, m in options)
              + (f"  (kept existing '{main.name}')" if color[main_i] is None else ""))
        if not APPLY:
            continue
        others = [m for m in members if m is not main]
        main.name = base
        main.variants = variants
        main.pic = variants[0].pic or main.pic
        extra = [x for m in members for x in m.pics if x and x not in {v.pic for v in variants}]
        main.pics = list(dict.fromkeys(extra))
        main.tags = merge_tags([m.tags for m in members])
        main.featured = any(m.featured for m in members)
        main.in_stock = any(m.in_stock for m in members)
        main.sold_count = sum(m.sold_count for m in members)
        main.name_ar = main.name_ar if color[main_i] is None else None  # old Arabic name had the color in it
        await main.save()
        for m in others:
            await m.delete()
    return plans, skipped


def fix_csv():
    if not CSV_PATH.exists():
        return
    with open(CSV_PATH, encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        cols, rows = reader.fieldnames, list(reader)
    plans, _ = plan_groups(rows, lambda r: r["name"], lambda r: r.get("category", ""), lambda r: r.get("price", ""))
    drop = set()
    for members, color, base in plans:
        main_i = pick_main(members, color)
        main = members[main_i]
        options = sorted([(color[i], m) for i, m in enumerate(members) if color[i]], key=lambda x: ORDER[x[0]])
        main["name"] = base
        if "slug" in main:
            main["slug"] = re.sub(r"[^a-z0-9]+", "-", base.lower()).strip("-")
        main["variants"] = "|".join(f"{c}@{m['pic']}" if m.get("pic") else c for c, m in options)
        main["pic"] = options[0][1].get("pic", "") or main.get("pic", "")
        main["tags"] = "|".join(merge_tags([[t for t in (m.get("tags") or "").split("|") if t] for m in members]))
        if "name_ar" in main and color[main_i] is not None:
            main["name_ar"] = ""
        drop.update(id(m) for m in members if m is not main)
    shutil.copy(CSV_PATH, CSV_PATH.with_name("products.before-variants.csv"))
    with open(CSV_PATH, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, cols)
        w.writeheader()
        w.writerows(r for r in rows if id(r) not in drop)
    print(f"products.csv: {len(rows)} rows -> {len(rows) - len(drop)} rows (backup: products.before-variants.csv)")


async def backup_db():
    import json
    from datetime import datetime

    docs = [p.model_dump(mode="json") for p in await Product.find_all().to_list()]
    out = Path(__file__).parent / f"products-backup-{datetime.now():%Y%m%d-%H%M%S}.json"
    out.write_text(json.dumps(docs, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Database backup: {out.name} ({len(docs)} products)")


async def main():
    await connect_db()
    try:
        if APPLY:
            await backup_db()
        print("Groups found in the database:" if APPLY else "Would merge (run with --apply):")
        plans, skipped = await fix_db()
        if not plans:
            print("  none")
        for names, why in skipped:
            print(f"  skipped {names}: {why}")
        if APPLY:
            fix_csv()
            print(f"Done. Merged {sum(len(m) for m, _, _ in plans)} products into {len(plans)}.")
    finally:
        await close_db()


if __name__ == "__main__":
    asyncio.run(main())
