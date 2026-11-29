from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    # Read from Backend/.env (never hardcode the password here).
    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", extra="ignore")

    MONGODB_URI: str
    MONGODB_DB: str = "pieces_of_art"
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"


settings = Settings()
IMAGES_DIR = BACKEND_DIR / "images"
