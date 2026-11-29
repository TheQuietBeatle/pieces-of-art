from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import IMAGES_DIR, settings
from app.core.db import close_db, connect_db
from app.routes import admin, categories, orders, products


@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_db()
    yield
    await close_db()


app = FastAPI(title="Pieces of Art API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Product photos dropped into Backend/images are served at /api/images/<file>.
# (Cloudinary replaces this before going live.)
IMAGES_DIR.mkdir(exist_ok=True)
app.mount("/api/images", StaticFiles(directory=IMAGES_DIR), name="images")

app.include_router(categories.router)
app.include_router(products.router)
app.include_router(orders.router)
app.include_router(admin.router)


@app.get("/api/health")
async def health():
    return {"status": "ok"}
