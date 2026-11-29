# Pieces of Art API (FastAPI + MongoDB Atlas)

Run every command from PowerShell, one line at a time, starting in this folder:

    cd G:\youanna\pieces-of-art\Backend

First time only:

    python -m venv venv
    venv\Scripts\python -m pip install -r requirements.txt
    venv\Scripts\python seed.py

Start the API (leave this window open):

    venv\Scripts\python -m uvicorn app.main:app --reload --port 8000

Check: http://localhost:8000/api/products and http://localhost:8000/docs

## Adding real products
1. Copy products_template.csv, fill one row per product (Excel works, save as .xlsx or "CSV UTF-8").
2. Put photos in Backend\images and write just the file name in the `pic` column.
3. venv\Scripts\python import_products.py products.xlsx --remove-samples

Re-running the import updates products with the same name instead of duplicating them.

## Endpoints
- GET /api/categories            (?group=jewelry|perfumes)
- GET /api/products              (?category=rings &group=perfumes &featured=true &q=pearl &limit= &skip=)
- GET /api/products/{id}
- GET /api/images/{file}
