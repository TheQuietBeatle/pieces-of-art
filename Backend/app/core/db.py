import beanie
import certifi
from beanie import init_beanie

from app.core.config import settings
from app.models import ALL_MODELS

# Beanie 2.x uses PyMongo's async client; Beanie 1.x uses Motor.
if int(beanie.__version__.split(".")[0]) >= 2:
    from pymongo import AsyncMongoClient as _Client
else:
    from motor.motor_asyncio import AsyncIOMotorClient as _Client

_client = None


async def connect_db():
    global _client
    # certifi avoids the common "SSL: CERTIFICATE_VERIFY_FAILED" error on Windows.
    _client = _Client(settings.MONGODB_URI, tlsCAFile=certifi.where())
    await init_beanie(database=_client[settings.MONGODB_DB], document_models=ALL_MODELS)


async def close_db():
    if _client is not None:
        result = _client.close()
        if hasattr(result, "__await__"):
            await result
