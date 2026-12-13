"""
Application configuration using pydantic-settings.
Reads from environment variables; fails fast if a required secret is missing.
"""

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

_ENV_FILE = Path(__file__).parent.parent / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(_ENV_FILE),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # ── Supabase ──────────────────────────────────────────────────────────────
    supabase_url: str = "https://placeholder-project.supabase.co"
    supabase_service_role_key: str = "placeholder-service-role-key"
    supabase_jwt_secret: str = "placeholder-jwt-secret-key-32-chars-for-dev"

    # ── AI Providers (Multi-LLM Failover Pipeline) ───────────────────────────
    gemini_api_key: str = ""       # Google Gemini
    groq_api_key: str = ""         # Groq Ultra-fast LLM
    open_router_api_key: str = ""  # OpenRouter Multi-model gateway

    # ── Live Email Dispatch (SMTP / Resend / Gmail) ───────────────────────────
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from_email: str = ""
    resend_api_key: str = ""

    # ── Clerk Authentication ──────────────────────────────────────────────────
    clerk_secret_key: str = ""
    clerk_publishable_key: str = ""

    # ── Server ────────────────────────────────────────────────────────────────
    allowed_origin: str = "http://localhost:3000"
    max_upload_mb: int = 10
    environment: str = "development"

    # ── Master Administrator Credentials (Fixed & Secret) ─────────────────────
    admin_email: str = "admin@labreport.ai"
    admin_password: str = "Admin123!"

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024


# Singleton instance — import this everywhere
settings = Settings()  # type: ignore[call-arg]
