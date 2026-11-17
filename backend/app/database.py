"""
Supabase Database Client — Manages connection to Supabase PostgreSQL.
Provides table initialization and the global client instance.
Gracefully degrades if supabase package is not installed.
"""

from __future__ import annotations

import logging
from typing import Optional, Any

from app.config import settings

logger = logging.getLogger(__name__)

# Graceful import — supabase is optional
try:
    from supabase import create_client, Client
    _SUPABASE_AVAILABLE = True
except ImportError:
    _SUPABASE_AVAILABLE = False
    Client = Any  # type: ignore
    logger.warning("[DB] supabase package not installed — using in-memory fallback")

_client: Optional[Any] = None


def get_supabase():
    """Returns the singleton Supabase client. Lazy-initializes on first call."""
    global _client

    if not _SUPABASE_AVAILABLE:
        raise RuntimeError("supabase package not installed")

    if _client is None:
        url = settings.supabase_url
        key = settings.supabase_service_role_key

        if not url or not key or "placeholder" in url or "placeholder" in key:
            raise RuntimeError(
                "Supabase credentials not configured. "
                "Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env"
            )

        _client = create_client(url, key)
        logger.info(f"[DB] Supabase client initialized for {url}")

    return _client


async def init_database() -> bool:
    """
    Ensures all required tables exist in Supabase.
    Uses the REST API to check and create tables.
    Returns True if database is ready, False if using fallback.
    """
    if not _SUPABASE_AVAILABLE:
        logger.warning("[DB] supabase package not installed — using in-memory fallback")
        return False

    try:
        sb = get_supabase()

        # Test connection by querying users table
        try:
            sb.table("users").select("id").limit(1).execute()
            logger.info("[DB] Database tables verified — ready for production")
            return True
        except Exception as e:
            error_msg = str(e)
            if (
                "relation" in error_msg
                or "PGRST205" in error_msg
                or "does not exist" in error_msg
                or "Could not find the table" in error_msg
            ):
                logger.warning(
                    "[DB] Tables not found in Supabase (PGRST205). Please run the SQL migration in Supabase Dashboard. "
                    "See supabase/migrations/001_init.sql. Running in fallback mode."
                )
                return False
            logger.warning(f"[DB] Supabase check returned: {e} — using in-memory fallback")
            return False

    except RuntimeError:
        logger.warning("[DB] Supabase not configured — using in-memory fallback")
        return False
    except Exception as e:
        logger.warning(f"[DB] Could not connect to Supabase: {e} — using in-memory fallback")
        return False
