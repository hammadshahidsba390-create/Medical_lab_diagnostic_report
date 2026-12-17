"""
Auth middleware and security helpers — Production Grade.
Supports bcrypt password hashing, JWT creation/verification, and Supabase-backed user storage.
Falls back to in-memory storage when Supabase is not available.
"""

from __future__ import annotations

import asyncio
import logging
import sys
from datetime import UTC, datetime, timedelta

import bcrypt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt

from app.config import settings
from app.schemas import UserProfile, UserRole

logger = logging.getLogger(__name__)

security = HTTPBearer(auto_error=False)

# In-memory fallback user store (used when Supabase is not available)
_USER_STORE: dict[str, dict] = {}
_USE_DATABASE = False
_DB_INIT_DONE = False
_DB_INIT_LOCK: asyncio.Lock | None = None


# ── Password Hashing (bcrypt) ────────────────────────────────────────────────

def hash_password(password: str, salt: str | None = None) -> tuple[str, str]:
    """Hashes password with bcrypt. Returns (hash, salt) tuple."""
    if salt is None:
        salt = bcrypt.gensalt().decode("utf-8")

    # bcrypt includes the salt in the hash, but we store it separately for compatibility
    salt_bytes = salt.encode("utf-8") if isinstance(salt, str) else salt

    try:
        hashed = bcrypt.hashpw(password.encode("utf-8"), salt_bytes)
        return hashed.decode("utf-8"), salt
    except (ValueError, TypeError):
        # If salt isn't valid bcrypt salt, generate new one
        new_salt = bcrypt.gensalt()
        hashed = bcrypt.hashpw(password.encode("utf-8"), new_salt)
        return hashed.decode("utf-8"), new_salt.decode("utf-8")


def verify_password(password: str, hashed: str, salt: str) -> bool:
    """Verifies password against bcrypt hash."""
    try:
        return bcrypt.checkpw(
            password.encode("utf-8"),
            hashed.encode("utf-8")
        )
    except (ValueError, TypeError):
        return False



def _init_fallback_users():
    """Creates default users in memory when no database is available."""
    admin_mail = settings.admin_email.lower().strip()
    pw_hash, salt = hash_password(settings.admin_password)
    _USER_STORE[admin_mail] = {
        "id": "admin-001",
        "email": admin_mail,
        "password_hash": pw_hash,
        "salt": salt,
        "role": UserRole.admin,
        "created_at": datetime.now(UTC),
    }
    if "demo@labreport.ai" not in _USER_STORE:
        d_pw_hash, d_salt = hash_password("User123!")
        _USER_STORE["demo@labreport.ai"] = {
            "id": "user-001",
            "email": "demo@labreport.ai",
            "password_hash": d_pw_hash,
            "salt": d_salt,
            "role": UserRole.user,
            "created_at": datetime.now(UTC),
        }

# Initialize in-memory fallback users at module load
_init_fallback_users()


def _row_to_user_dict(row: dict) -> dict:
    """Convert a Supabase users row into the in-memory user dictionary format."""
    return {
        "id": str(row["id"]),
        "email": row["email"],
        "password_hash": row["password_hash"],
        "salt": row["salt"],
        "role": UserRole(row["role"]),
        "created_at": row["created_at"],
    }


def _seed_db_users():
    """Ensures admin and demo accounts are present and syncs their real DB UUIDs into cache."""
    try:
        from app.database import get_supabase
        sb = get_supabase()

        admin_mail = settings.admin_email.lower().strip()
        admin_hash, admin_salt = hash_password(settings.admin_password)
        res = sb.table("users").select("*").eq("email", admin_mail).limit(1).execute()
        if not res.data or len(res.data) == 0:
            ins = sb.table("users").insert({
                "email": admin_mail,
                "password_hash": admin_hash,
                "salt": admin_salt,
                "role": "admin",
            }).execute()
            if ins.data:
                _USER_STORE[admin_mail] = _row_to_user_dict(ins.data[0])
            logger.info(f"[AUTH] Seeded {admin_mail} into Supabase")
        else:
            row = res.data[0]
            upd = sb.table("users").update({
                "role": "admin",
                "password_hash": admin_hash,
                "salt": admin_salt,
            }).eq("id", row["id"]).execute()
            cached_row = upd.data[0] if upd.data else row
            _USER_STORE[admin_mail] = _row_to_user_dict(cached_row)
            logger.info(f"[AUTH] Verified and updated administrator account credentials for {admin_mail}")

        res_demo = sb.table("users").select("*").eq("email", "demo@labreport.ai").limit(1).execute()
        if not res_demo.data or len(res_demo.data) == 0:
            demo_hash, demo_salt = hash_password("User123!")
            ins_demo = sb.table("users").insert({
                "email": "demo@labreport.ai",
                "password_hash": demo_hash,
                "salt": demo_salt,
                "role": "user",
            }).execute()
            if ins_demo.data:
                _USER_STORE["demo@labreport.ai"] = _row_to_user_dict(ins_demo.data[0])
            logger.info("[AUTH] Seeded demo@labreport.ai into Supabase")
        else:
            _USER_STORE["demo@labreport.ai"] = _row_to_user_dict(res_demo.data[0])
    except Exception as e:
        logger.warning(f"[AUTH] Seeding DB users failed: {e}")


def set_database_mode(enabled: bool):
    """Called during startup to indicate whether Supabase is available."""
    global _USE_DATABASE, _DB_INIT_DONE
    _USE_DATABASE = enabled
    _DB_INIT_DONE = True
    auth_router = sys.modules.get("app.routers.auth")
    if auth_router is not None:
        auth_router._USE_DATABASE = enabled
    _init_fallback_users()
    if not enabled:
        logger.info("[AUTH] Running in fallback mode (in-memory user store)")
    else:
        logger.info("[AUTH] Running in database mode (Supabase PostgreSQL)")
        _seed_db_users()


async def ensure_database_ready() -> None:
    """Lazy one-time startup init for serverless runtimes if ASGI lifespan was skipped."""
    global _DB_INIT_LOCK
    if _DB_INIT_DONE:
        return
    if _DB_INIT_LOCK is None:
        _DB_INIT_LOCK = asyncio.Lock()
    async with _DB_INIT_LOCK:
        if _DB_INIT_DONE:
            return
        try:
            from app.database import init_database
            db_ready = await init_database()
            set_database_mode(db_ready)
        except Exception as exc:
            logger.warning(f"[DB] Lazy init failed: {exc} — using fallback mode")
            set_database_mode(False)




# ── JWT Token Management ─────────────────────────────────────────────────────

def create_access_token(user_id: str, email: str, role: UserRole) -> str:
    """Generates JWT access token signed with Supabase JWT secret."""
    expire = datetime.now(UTC) + timedelta(days=7)
    payload = {
        "sub": user_id,
        "email": email,
        "role": role.value,
        "aud": "authenticated",
        "exp": expire,
        "iat": datetime.now(UTC),
    }
    return jwt.encode(payload, settings.supabase_jwt_secret, algorithm="HS256")


# ── User Lookup (Database or Fallback) ────────────────────────────────────────

def _get_user_from_db(email: str) -> dict | None:
    """Fetches user from Supabase PostgreSQL."""
    try:
        from app.database import get_supabase
        sb = get_supabase()
        result = sb.table("users").select("*").eq("email", email).limit(1).execute()
        if result.data and len(result.data) > 0:
            row = result.data[0]
            return {
                "id": row["id"],
                "email": row["email"],
                "password_hash": row["password_hash"],
                "salt": row["salt"],
                "role": UserRole(row["role"]),
                "created_at": row["created_at"],
            }
        return None
    except Exception as e:
        logger.error(f"[AUTH] Database lookup failed: {e}")
        return None


def _create_user_in_db(email: str, password_hash: str, salt: str, role: UserRole) -> dict | None:
    """Creates a new user in Supabase PostgreSQL."""
    try:
        from app.database import get_supabase
        sb = get_supabase()
        result = sb.table("users").insert({
            "email": email,
            "password_hash": password_hash,
            "salt": salt,
            "role": role.value,
        }).execute()

        if result.data and len(result.data) > 0:
            row = result.data[0]
            return {
                "id": row["id"],
                "email": row["email"],
                "password_hash": row["password_hash"],
                "salt": row["salt"],
                "role": UserRole(row["role"]),
                "created_at": row["created_at"],
            }
        return None
    except Exception as e:
        logger.error(f"[AUTH] Database user creation failed: {e}")
        return None


def get_user(email: str) -> dict | None:
    """Gets user from in-memory cache first, then database."""
    cached = _USER_STORE.get(email)
    if cached and not (_USE_DATABASE and cached.get("id") in ("admin-001", "user-001")):
        return cached
    if _USE_DATABASE:
        user = _get_user_from_db(email)
        if user:
            _USER_STORE[email] = user
            return user
    return cached


def create_user(email: str, password: str, role: UserRole = UserRole.user) -> dict | None:
    """Creates user in database or in-memory fallback."""
    pw_hash, salt = hash_password(password)

    if _USE_DATABASE:
        db_user = _create_user_in_db(email, pw_hash, salt, role)
        if db_user:
            _USER_STORE[email] = db_user
            return db_user
        logger.warning(f"[AUTH] Database user creation failed for {email}, falling back to in-memory store")

    import uuid
    user_id = str(uuid.uuid4())
    user_record = {
        "id": user_id,
        "email": email,
        "password_hash": pw_hash,
        "salt": salt,
        "role": role,
        "created_at": datetime.now(UTC),
    }
    _USER_STORE[email] = user_record
    return user_record


def update_user_password(email: str, password: str) -> bool:
    """Update a user's password in the active store."""
    pw_hash, salt = hash_password(password)
    user_record = _USER_STORE.get(email)
    if not user_record:
        return False

    if _USE_DATABASE:
        try:
            from app.database import get_supabase
            get_supabase().table("users").update({
                "password_hash": pw_hash,
                "salt": salt,
            }).eq("email", email).execute()
        except Exception as exc:
            logger.error("[AUTH] Database password update failed: %s", exc)
            return False

    user_record["password_hash"] = pw_hash
    user_record["salt"] = salt
    return True


# ── FastAPI Dependencies ──────────────────────────────────────────────────────

async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
) -> UserProfile:
    """
    Verifies the JWT and returns the user profile.
    Raises 401 if the token is missing, invalid, or expired.
    """
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "AUTH_REQUIRED", "message": "Authentication required. Please log in."},
        )

    token = credentials.credentials

    try:
        payload = jwt.decode(
            token,
            settings.supabase_jwt_secret,
            algorithms=["HS256"],
            options={"verify_aud": False},
        )
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "INVALID_TOKEN", "message": "Invalid or expired session. Please log in again."},
        )

    user_id = payload.get("sub")
    email = payload.get("email", "")
    role_str = payload.get("role", "user")

    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "INVALID_TOKEN", "message": "Token missing user ID."},
        )

    return UserProfile(
        id=user_id,
        email=email,
        role=UserRole(role_str) if role_str in ("user", "admin") else UserRole.user,
        created_at=datetime.now(UTC),
    )


async def require_admin(user: UserProfile = Depends(get_current_user)) -> UserProfile:
    """Dependency ensuring current user has admin privileges."""
    if user.role != UserRole.admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "ADMIN_REQUIRED", "message": "Access denied. Admin role required."},
        )
    return user


async def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
) -> UserProfile | None:
    """Returns the user profile if a valid token is provided, else None."""
    if credentials is None:
        return None
    try:
        return await get_current_user(credentials)
    except HTTPException:
        return None
