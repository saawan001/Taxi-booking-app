from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    DATABASE_URL: str
    JWT_SECRET_KEY: str = "dev-secret-key-change-in-production"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # CORS configuration (comma-separated origins via env, or default local dev origins)
    CORS_ORIGINS: str = (
        "http://localhost:3000,http://127.0.0.1:3000,"
        "http://localhost:5173,http://127.0.0.1:5173,"
        "http://localhost:4173,http://127.0.0.1:4173,"
        "http://localhost:8080,http://127.0.0.1:8080,"
        "http://localhost:3001"
    )
    CORS_ALLOW_ORIGIN_REGEX: str | None = ".*"

    # Geocoding settings
    GEOCODING_PROVIDER: str = "nominatim"
    NOMINATIM_BASE_URL: str = "https://nominatim.openstreetmap.org"
    NOMINATIM_USER_AGENT: str = "TaxiApp/1.0 (contact@taxiapp.local)"

    # Routing settings
    ROUTING_PROVIDER: str = "osrm"
    OSRM_BASE_URL: str = "https://router.project-osrm.org"

    # Cache & Rate limits
    GEOCODING_CACHE_TTL: int = 86400  # 24 hours
    ROUTING_CACHE_TTL: int = 3600      # 1 hour

    # Payment gateway settings (e.g., razorpay)
    PAYMENT_GATEWAY: str = "razorpay"
    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""

    # Email / SMTP settings (optional)
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = ""

    # Firebase push notifications (optional)
    FIREBASE_CREDENTIALS_PATH: str = ""

    # Groq AI settings (optional)
    GROQ_API_KEY: str = ""
    GROQ_MODEL: str = "llama-3.1-8b-instant"

    # Google OAuth 2.0 (keep GOOGLE_CLIENT_SECRET on backend only via env var)
    GOOGLE_CLIENT_ID: str = "1017437002915-dtg8m7jfpe7deg69jchhuvkvi2l9f6pg.apps.googleusercontent.com"
    GOOGLE_CLIENT_SECRET: str = ""
    GOOGLE_ANDROID_CLIENT_ID: str = "1017437002915-me0qvs8m8ldq62jdh5b2njuc2h0q6s2f.apps.googleusercontent.com"
    GOOGLE_IOS_CLIENT_ID: str = "1017437002915-lasr1dk89vbmd6d8cm62i3m5e8qt29mg.apps.googleusercontent.com"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


settings = Settings()
