from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    # Read from Backend/.env (never hardcode the password here).
    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", extra="ignore")

    MONGODB_URI: str
    MONGODB_DB: str = "pieces_of_art"
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Admin dashboard. Set ADMIN_PASSWORD in .env; admin login is disabled while it is empty.
    ADMIN_PASSWORD: str = ""
    # Signs admin login tokens. If empty, a random one is made at startup
    # (then admins must log in again after every server restart).
    JWT_SECRET: str = ""
    ADMIN_TOKEN_HOURS: int = 12
    MAX_UPLOAD_MB: int = 8
    # Vercel Blob store token (set in Vercel's environment variables for the live site).
    # Empty = photos are saved in Backend/images on this computer.
    BLOB_READ_WRITE_TOKEN: str = ""

    # New-order alerts (optional; see app/services/notify.py)
    RESEND_API_KEY: str = ""
    NOTIFY_EMAIL_FROM: str = "Pieces of Art <onboarding@resend.dev>"
    CALLMEBOT_API_KEY: str = ""
    # Email through a Gmail account instead of Resend (no domain needed). SMTP_PASSWORD is a Google
    # "app password" (16 letters), not the normal Gmail password. When SMTP_USER is set it is used first.
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_FROM_NAME: str = "Pieces of Art"


settings = Settings()
IMAGES_DIR = BACKEND_DIR / "images"
