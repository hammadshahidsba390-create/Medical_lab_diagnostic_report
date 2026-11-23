"""
Auth router — Production endpoints for user registration, OTP verification,
login, profile retrieval, and session management.
Uses Supabase database with in-memory fallback.
"""

from __future__ import annotations

import logging
import os
import re
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, field_validator

from app.auth import (
    create_access_token,
    create_user,
    get_current_user,
    get_user,
    hash_password,
    update_user_password,
    verify_password,
    _USE_DATABASE,
)
from app.config import settings
from app.email_service import send_verification_email
from app.schemas import ClerkSyncRequest, ConsentRequest, MeResponse, UserProfile, UserRole

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth")

_EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

# In-memory OTP store (used when Supabase is not available)
_OTP_STORE: dict[str, dict] = {}


class RegisterRequest(BaseModel):
    email: str
    password: str
    otp_code: str | None = None
    role: UserRole = UserRole.user

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        clean = v.strip().lower()
        if not _EMAIL_REGEX.match(clean):
            raise ValueError("Invalid email format")
        return clean

    @field_validator("password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        if len(v) < 7 or len(v) > 15:
            raise ValueError("Password must be between 7 and 15 characters long")
        return v

    @field_validator("otp_code")
    @classmethod
    def validate_otp_code(cls, value: str | None) -> str | None:
        if value is None:
            return None
        code = value.strip()
        if len(code) != 6 or not code.isdigit():
            raise ValueError("Verification code must be exactly 6 digits")
        return code


class LoginRequest(BaseModel):
    email: str
    password: str

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        clean = value.strip().lower()
        if not _EMAIL_REGEX.match(clean):
            raise ValueError("Invalid email format")
        return clean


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
    expires_in_seconds: int = 600


class ForgotPasswordRequest(BaseModel):
    email: str

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        clean = value.strip().lower()
        if not _EMAIL_REGEX.match(clean):
            raise ValueError("Invalid email format")
        return clean


class ResetPasswordRequest(BaseModel):
    email: str
    code: str
    new_password: str

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        clean = value.strip().lower()
        if not _EMAIL_REGEX.match(clean):
            raise ValueError("Invalid email format")
        return clean

    @field_validator("code")
    @classmethod
    def validate_code(cls, value: str) -> str:
        code = value.strip()
        if len(code) != 6 or not code.isdigit():
            raise ValueError("Verification code must be exactly 6 digits")
        return code

    @field_validator("new_password")
    @classmethod
    def validate_new_password(cls, value: str) -> str:
        if len(value) < 7 or len(value) > 15:
            raise ValueError("Password must be between 7 and 15 characters long")
        return value


class ForgotPasswordResponse(BaseModel):
    message: str
    expires_in_seconds: int = 600


class AuthConfigResponse(BaseModel):
    signup_email_verification_required: bool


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


def _invalidate_otp(email: str) -> None:
    """Invalidate a code that could not be delivered to the user."""
    _OTP_STORE.pop(email, None)
    if _USE_DATABASE:
        try:
            from app.database import get_supabase
            get_supabase().table("otp_codes").update({"used": True}).eq("email", email).eq("used", False).execute()
        except Exception as exc:
            logger.warning("[OTP] Could not invalidate an undelivered code: %s", exc)


def _is_render_deployment() -> bool:
    """Render supplies RENDER=true; treat it as production even if ENVIRONMENT is unset."""
    return os.getenv("RENDER", "").strip().lower() == "true"


def _is_production() -> bool:
    return _is_render_deployment() or settings.environment.strip().lower() in ("production", "prod")


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("/config", response_model=AuthConfigResponse)
async def get_auth_config() -> AuthConfigResponse:
    """Expose signup verification mode so the UI matches the server policy."""
    return AuthConfigResponse(signup_email_verification_required=_is_production())


@router.post(
    "/send-code",
    response_model=SendCodeResponse,
    summary="Send 6-digit verification code to email",
)
async def send_verification_code_endpoint(payload: SendCodeRequest) -> SendCodeResponse:
    if not _is_production():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "SIGNUP_VERIFICATION_DISABLED", "message": "Email verification is disabled in local development."},
        )

    email_clean = payload.email.lower().strip()
    code = str(secrets.randbelow(900_000) + 100_000)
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
            expires_in_seconds=600,
        )
    else:
        # Never expose a local OTP as a substitute for email verification.
        _invalidate_otp(email_clean)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "code": "EMAIL_UNAVAILABLE",
                "message": "We could not send a verification code. Please try again later.",
            },
        )


@router.post(
    "/forgot-password",
    response_model=ForgotPasswordResponse,
    response_model_exclude_none=True,
    summary="Send a password reset code if the account exists",
)
async def request_password_reset(payload: ForgotPasswordRequest) -> ForgotPasswordResponse:
    message = "If an account exists for this email, a reset code has been sent."
    user_record = get_user(payload.email)

    if user_record:
        code = str(secrets.randbelow(900_000) + 100_000)
        expires_at = datetime.now(timezone.utc) + timedelta(minutes=10)
        _store_otp(payload.email, code, expires_at)
        email_sent = send_verification_email(payload.email, code, purpose="password_reset")

        if email_sent:
            logger.info("[AUTH] Password reset email sent")
        else:
            _invalidate_otp(payload.email)
            logger.warning("[AUTH] Password reset email unavailable")
            # In local development, surface email misconfiguration instead of
            # presenting an unusable reset-code form. Keep production responses
            # generic so account existence is not disclosed.
            if not _is_production():
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail={
                        "code": "EMAIL_UNAVAILABLE",
                        "message": "We could not send a reset code. Please try again later.",
                    },
                )

    return ForgotPasswordResponse(message=message)


@router.post(
    "/reset-password",
    summary="Reset a password with a one-time email code",
)
async def reset_password(payload: ResetPasswordRequest) -> dict[str, str]:
    user_record = get_user(payload.email)
    if not user_record or not _verify_otp(payload.email, payload.code):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_CODE", "message": "Invalid or expired reset code."},
        )

    if not update_user_password(payload.email, payload.new_password):
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={"code": "PASSWORD_RESET_FAILED", "message": "Unable to update the password. Please request a new code."},
        )

    return {"message": "Password updated. Sign in with your new password."}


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

    if len(payload.password) < 7 or len(payload.password) > 15:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_PASSWORD_LENGTH", "message": "Password must be between 7 and 15 characters long."},
        )

    # All public registrations are strictly assigned standard patient role
    # Admin is unique and cannot be registered publicly
    assigned_role = UserRole.user

    if _is_production() and (not payload.otp_code or not _verify_otp(email_clean, payload.otp_code)):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_CODE", "message": "Invalid or expired verification code."},
        )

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
    email_clean = payload.email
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


@router.post(
    "/clerk-sync",
    response_model=AuthResponse,
    summary="Synchronize Clerk authenticated user with backend and issue JWT",
)
async def clerk_sync(payload: ClerkSyncRequest) -> AuthResponse:
    email = payload.email.lower().strip()
    if not email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_EMAIL", "message": "Email is required."},
        )

    is_admin = email.lower() == settings.admin_email.lower().strip()
    role_to_assign = UserRole.admin if is_admin else UserRole.user

    user_record = get_user(email)
    if not user_record:
        user_record = create_user(
            email=email,
            password=secrets.token_urlsafe(32),
            role=role_to_assign,
        )
    elif is_admin and (user_record.get("role") != UserRole.admin):
        user_record["role"] = UserRole.admin

    role = user_record["role"] if isinstance(user_record["role"], UserRole) else UserRole(user_record["role"])
    token = create_access_token(
        user_id=user_record["id"],
        email=user_record["email"],
        role=role,
    )
    profile = UserProfile(
        id=user_record["id"],
        email=user_record["email"],
        role=role,
        created_at=datetime.now(timezone.utc),
    )
    return AuthResponse(access_token=token, user=profile)
