r"""Remove one product by its exact name (a JSON backup of it is saved first).

    venv\Scripts\python remove_product.py "Product name"
"""
import asyncio
import json
import sys
from datetime import datetime
from pathlib import Path

from app.core.db import close_db, connect_db
from app.models import Product


async def main():
    if len(sys.argv) < 2:
        print(__doc__)
        return
    name = sys.argv[1]
    await connect_db()
    try:
        found = await Product.find(Product.name == name).to_list()
        if not found:
            print(f"No product named '{name}'.")
            return
        out = Path(__file__).parent / f"removed-{datetime.now():%Y%m%d-%H%M%S}.json"
        out.write_text(json.dumps([p.model_dump(mode="json") for p in found], ensure_ascii=False, indent=1), encoding="utf-8")
        for p in found:
            await p.delete()
        print(f"Removed {len(found)} product(s) named '{name}'. Backup: {out.name}")
    finally:
        await close_db()


if __name__ == "__main__":
    asyncio.run(main())
