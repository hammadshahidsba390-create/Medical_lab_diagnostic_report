import pytest

from app.config import settings
from app.routers import auth as auth_router


@pytest.fixture(autouse=True)
def local_email_verification(monkeypatch):
    """Keep auth tests isolated while modeling successful email delivery."""
    monkeypatch.setattr(settings, "environment", "test")
    monkeypatch.delenv("RENDER", raising=False)
    monkeypatch.setattr(auth_router, "_USE_DATABASE", False)
    monkeypatch.setattr(auth_router, "_is_production", lambda: True)
    monkeypatch.setattr(auth_router, "send_verification_email", lambda *_args, **_kwargs: True)
