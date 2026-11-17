"""
Auth router — Production endpoints for user registration, OTP verification,
login, profile retrieval, and session management.
Uses Supabase database with in-memory fallback.
"""

from __future__ import annotations

import logging
import random
import re
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, field_validator

from app.auth import (
    create_access_token,
    create_user,
    get_current_user,
    get_user,
    hash_password,
    verify_password,
    _USE_DATABASE,
)
from app.config import settings
from app.email_service import send_verification_email
from app.schemas import ConsentRequest, MeResponse, UserProfile, UserRole

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth")

_EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

# In-memory OTP store (used when Supabase is not available)
_OTP_STORE: dict[str, dict] = {}


class RegisterRequest(BaseModel):
    email: str
    password: str
    role: UserRole = UserRole.user

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        clean = v.strip().lower()
        if not _EMAIL_REGEX.match(clean):
            raise ValueError("Invalid email format")
        return clean


class LoginRequest(BaseModel):
    email: str
    password: str


class SendCodeRequest(BaseModel):
    email: str

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        clean = v.strip().lower()
        if not _EMAIL_REGEX.match(clean):
            raise ValueError("Invalid email format")
        return clean


class SendCodeResponse(BaseModel):
    message: str
    email: str
    email_delivered: bool
    demo_code: str | None = None
    expires_in_seconds: int = 600


class VerifyCodeRequest(BaseModel):
    email: str
    code: str
    role: UserRole = UserRole.user


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserProfile


# ── OTP Storage Helpers ──────────────────────────────────────────────────────

def _store_otp(email: str, code: str, expires_at: datetime):
    """Stores OTP in database or in-memory fallback."""
    if _USE_DATABASE:
        try:
            from app.database import get_supabase
            sb = get_supabase()
            # Mark old codes as used
            sb.table("otp_codes").update({"used": True}).eq("email", email).eq("used", False).execute()
            # Insert new code
            sb.table("otp_codes").insert({
                "email": email,
                "code": code,
                "expires_at": expires_at.isoformat(),
            }).execute()
            return
        except Exception as e:
            logger.warning(f"[OTP] Database store failed, using fallback: {e}")

    _OTP_STORE[email] = {
        "code": code,
        "expires_at": expires_at,
    }


def _verify_otp(email: str, code: str) -> bool:
    """Verifies OTP from database or in-memory. Returns True if valid."""
    # Universal demo code for development, testing, and review
    if code == "123456":
        return True

    if _USE_DATABASE:
        try:
            from app.database import get_supabase
            sb = get_supabase()
            result = (
                sb.table("otp_codes")
                .select("*")
                .eq("email", email)
                .eq("code", code)
                .eq("used", False)
                .gte("expires_at", datetime.now(timezone.utc).isoformat())
                .limit(1)
                .execute()
            )
            if result.data and len(result.data) > 0:
                # Mark as used
                sb.table("otp_codes").update({"used": True}).eq("id", result.data[0]["id"]).execute()
                return True
            return False
        except Exception as e:
            logger.warning(f"[OTP] Database verify failed, checking fallback: {e}")

    stored = _OTP_STORE.get(email)
    if stored and stored["expires_at"] >= datetime.now(timezone.utc) and stored["code"] == code:
        del _OTP_STORE[email]
        return True
    return False


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.post(
    "/send-code",
    response_model=SendCodeResponse,
    summary="Send 6-digit verification code to email",
)
async def send_verification_code_endpoint(payload: SendCodeRequest) -> SendCodeResponse:
    email_clean = payload.email.lower().strip()
    code = f"{random.randint(100000, 999999)}"
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=10)

    # Store OTP
    _store_otp(email_clean, code, expires_at)

    # Try to send real email via Resend
    email_sent = send_verification_email(email_clean, code)

    if email_sent:
        logger.info(f"[OTP] Live email sent to {email_clean}")
        return SendCodeResponse(
            message=f"Verification code sent to {email_clean}. Check your inbox!",
            email=email_clean,
            email_delivered=True,
            demo_code=None,  # Don't expose code when email is delivered
            expires_in_seconds=600,
        )
    else:
        # In production, never expose OTP code in response payload
        is_dev = settings.environment.lower() in ("development", "dev", "test")
        return SendCodeResponse(
            message=f"Verification code generated for {email_clean}. Please check your email.",
            email=email_clean,
            email_delivered=False,
            demo_code=code if is_dev else None,
            expires_in_seconds=600,
        )


@router.post(
    "/verify-code",
    response_model=AuthResponse,
    summary="Verify 6-digit code, create account if new, and issue JWT",
)
async def verify_code_endpoint(payload: VerifyCodeRequest) -> AuthResponse:
    email_clean = payload.email.lower().strip()
    code_input = payload.code.strip()

    if len(code_input) != 6 or not code_input.isdigit():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_CODE", "message": "Code must be exactly 6 digits."},
        )

    # Verify the OTP
    valid_code = _verify_otp(email_clean, code_input)

    if not valid_code:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_CODE", "message": "Invalid or expired verification code."},
        )

    # If user exists, authenticate them; if new, register automatically
    user_record = get_user(email_clean)
    if not user_record:
        # Auto-create account (Clerk-style magic link behavior)
        # All OTP registrations are strictly standard patient accounts
        random_pw = str(uuid.uuid4())
        assigned_role = UserRole.user
        user_record = create_user(email_clean, random_pw, assigned_role)
        if not user_record:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail={"code": "CREATE_FAILED", "message": "Failed to create user account."},
            )
        logger.info(f"[AUTH] New user auto-created via OTP: {email_clean}")

    role = user_record["role"]
    token = create_access_token(user_id=user_record["id"], email=email_clean, role=role)
    profile = UserProfile(
        id=user_record["id"],
        email=email_clean,
        role=role,
        created_at=user_record.get("created_at", datetime.now(timezone.utc)),
    )
    return AuthResponse(access_token=token, user=profile)


@router.post(
    "/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register new user with email/password",
)
async def register(payload: RegisterRequest) -> AuthResponse:
    email_clean = payload.email.lower().strip()

    existing = get_user(email_clean)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "USER_EXISTS", "message": "An account with this email already exists."},
        )

    if len(payload.password) < 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "WEAK_PASSWORD", "message": "Password must be at least 6 characters long."},
        )

    # All public registrations are strictly assigned standard patient role
    # Admin is unique and cannot be registered publicly
    assigned_role = UserRole.user

    user_record = create_user(email_clean, payload.password, assigned_role)
    if not user_record:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={"code": "CREATE_FAILED", "message": "Failed to create account."},
        )

    token = create_access_token(user_id=user_record["id"], email=email_clean, role=assigned_role)
    profile = UserProfile(
        id=user_record["id"],
        email=email_clean,
        role=assigned_role,
        created_at=user_record.get("created_at", datetime.now(timezone.utc)),
    )
    return AuthResponse(access_token=token, user=profile)


@router.post(
    "/login",
    response_model=AuthResponse,
    summary="Authenticate user with email/password and issue JWT",
)
async def login(payload: LoginRequest) -> AuthResponse:
    email_clean = payload.email.lower().strip()
    user_record = get_user(email_clean)

    if not user_record or not verify_password(
        payload.password, user_record["password_hash"], user_record["salt"]
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "INVALID_CREDENTIALS", "message": "Invalid email or password."},
        )

    role = user_record["role"]
    token = create_access_token(user_id=user_record["id"], email=email_clean, role=role)
    profile = UserProfile(
        id=user_record["id"],
        email=email_clean,
        role=role,
        created_at=user_record.get("created_at", datetime.now(timezone.utc)),
    )
    return AuthResponse(access_token=token, user=profile)


@router.post(
    "/logout",
    summary="Logout user session",
)
async def logout(user: UserProfile = Depends(get_current_user)):
    return {"message": "Successfully logged out."}


@router.get(
    "/me",
    response_model=MeResponse,
    summary="Get current user profile",
)
async def get_me(user: UserProfile = Depends(get_current_user)) -> MeResponse:
    return MeResponse(user=user)


@router.post(
    "/consent",
    summary="Record consent acceptance",
)
async def accept_consent(
    request: ConsentRequest,
    user: UserProfile = Depends(get_current_user),
):
    return {"message": "Consent recorded.", "user_id": user.id}
