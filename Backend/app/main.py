from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import IMAGES_DIR, settings
from app.core.db import close_db, connect_db
from app.routes import admin, categories, marketing_admin, orders, products, site
from app.routes.site import site_lock_middleware


@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_db()
    yield
    await close_db()


app = FastAPI(title="Pieces of Art API", lifespan=lifespan)

# Added before CORS so CORS stays the outer layer (423 replies still get CORS headers).
app.middleware("http")(site_lock_middleware)


@app.middleware("http")
async def security_headers_middleware(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    # The API only returns JSON and images, so it can lock everything down.
    response.headers.setdefault("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()")
    return response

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
app.include_router(marketing_admin.router)
app.include_router(site.router)


@app.get("/api/health")
async def health():
    return {"status": "ok"}
