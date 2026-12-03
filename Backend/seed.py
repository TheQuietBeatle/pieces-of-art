r"""Create the categories and a few sample products.

Run from the Backend folder:   venv\Scripts\python seed.py
Delete the samples later:      venv\Scripts\python seed.py --remove-samples
"""
import asyncio
import sys

from app.core.db import close_db, connect_db
from app.models import Category, Product, Variant

# Placeholder photos from frontend/public/images (served by Vite). Real photos replace these.
IMG = {
    "bracelets": "/images/cat_bracelets.jpg",
    "necklaces": "/images/cat_necklaces.jpg",
    "rings": "/images/cat_rings.jpg",
    "earrings": "/images/cat_earrings.jpg",
    "pearlBracelet": "/images/product_pearl_bracelet.jpg",
    "goldCuff": "/images/product_gold_cuff.jpg",
    "pendant": "/images/product_diamond_necklace.jpg",
    "perfume": "/images/product_amber_perfume.jpg",
    "perfumeMen": "/images/cat_perfumes.jpg",
}

CATEGORIES = [
    ("bracelets", "Bracelets", "أساور", "jewelry", IMG["bracelets"]),
    ("necklaces", "Necklaces", "قلادات", "jewelry", IMG["necklaces"]),
    ("rings", "Rings", "خواتم", "jewelry", IMG["rings"]),
    ("earrings", "Earrings", "أقراط", "jewelry", IMG["earrings"]),
    ("men", "Men", "رجالي", "perfumes", IMG["perfumeMen"]),
    ("women", "Women", "حريمي", "perfumes", IMG["perfume"]),
    ("mini-travel", "Mini & Travel", "ميني وسفر", "perfumes", IMG["perfumeMen"]),
    ("perfumes-women", "Women's Perfumes", "عطور حريمية", "perfumes", IMG["perfume"]),
    ("hair-mists", "Hair Mists", "معطرات الشعر", "perfumes", IMG["perfume"]),
    ("perfume-sets", "Perfume Sets", "مجموعات عطور", "perfumes", IMG["perfume"]),
    ("accessories-sets", "Accessories Sets", "مجموعات إكسسوارات", "perfumes", IMG["earrings"]),
    ("custom-name-necklaces", "Customized Name Necklaces", "سلاسل بالاسم", "custom", "/images/custom-name-necklace.jpg"),
    ("custom-keychains", "Keychain Customization", "ميداليات مخصصة", "custom", "/images/photo-keychain.jpg"),
]

SG = lambda s=5, g=5: [Variant(name="silver", stock=s), Variant(name="gold", stock=g)]

SAMPLES = [
    dict(name="Twisted Pearl Bracelet", name_ar="سوار اللؤلؤ الملتوي", desc="Freshwater pearls on a twisted chain.",
         price=1250, price_usd=40, category="bracelets", pic=IMG["pearlBracelet"], variants=SG(), badge="Buy 2 get 1", featured=True),
    dict(name="Hammered Gold Cuff", name_ar="أسورة مطروقة", desc="Hand-hammered open cuff.",
         price=850, price_usd=28, category="bracelets", pic=IMG["goldCuff"], variants=SG(3, 0), featured=True),
    dict(name="Diamond Line Pendant", name_ar="قلادة الخط الماسي", desc="A fine line pendant on a delicate chain.",
         price=1450, price_usd=46, category="necklaces", pic=IMG["pendant"], variants=SG(), featured=True),
    dict(name="Nile Musk", name_ar="مسك النيل", desc="Soft white musk with amber.",
         price=1100, price_usd=35, category="women", pic=IMG["perfume"], size="50 ml", featured=True),
    dict(name="Cedar Noir", name_ar="سيدر نوار", desc="Cedarwood, vetiver and black pepper.",
         price=1200, price_usd=38, category="men", pic=IMG["perfumeMen"], size="100 ml"),
    dict(name="Stacking Ring", name_ar="خاتم رقيق", desc="Thin band made to stack.",
         price=450, price_usd=15, category="rings", pic=IMG["rings"], variants=SG()),
    dict(name="Drop Earrings", name_ar="حلق متدلي", desc="Light drop earrings for every day.",
         price=650, price_usd=21, category="earrings", pic=IMG["earrings"], variants=SG(), in_stock=False),
    dict(name="Travel Musk 10 ml", name_ar="مسك سفر", desc="Pocket size of our signature musk.",
         price=300, price_usd=10, category="mini-travel", pic=IMG["perfume"], size="10 ml"),
]


async def main():
    await connect_db()
    try:
        if "--remove-samples" in sys.argv:
            res = await Product.find(Product.is_sample == True).delete()  # noqa: E712
            print(f"Removed {res.deleted_count if res else 0} sample products.")
            return

        for i, (slug, name, name_ar, group, image) in enumerate(CATEGORIES):
            cat = await Category.find_one(Category.slug == slug)
            if cat:
                cat.name, cat.name_ar, cat.group, cat.order = name, name_ar, group, i
                cat.image = cat.image or image
                await cat.save()
            else:
                await Category(slug=slug, name=name, name_ar=name_ar, group=group, image=image, order=i).insert()
        print(f"Categories ready: {len(CATEGORIES)}")

        if await Product.find(Product.is_sample == False).count():  # noqa: E712
            print("Real products exist, so no samples were added.")
            return
        added = 0
        for data in SAMPLES:
            if not await Product.find_one(Product.name == data["name"]):
                await Product(**data, is_sample=True).insert()
                added += 1
        print(f"Sample products added: {added} (already there: {len(SAMPLES) - added})")
    finally:
        await close_db()


if __name__ == "__main__":
    asyncio.run(main())
