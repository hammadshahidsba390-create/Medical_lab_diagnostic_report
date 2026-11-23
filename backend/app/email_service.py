"""
Email Service — Sends live verification code emails via Resend API.
Falls back to console-printed codes when no API key is configured.
"""

from __future__ import annotations

import logging
from typing import Optional

import resend

from app.config import settings

logger = logging.getLogger(__name__)


def _build_otp_html(code: str, email: str, purpose: str = "signup") -> str:
    """Generates a branded HTML email template for OTP verification."""
    is_password_reset = purpose == "password_reset"
    title = "Reset your password" if is_password_reset else "Verify your email"
    instruction = (
        "Enter this 6-digit code to choose a new password for your MedReport Interpreter account."
        if is_password_reset
        else "Enter this 6-digit code to verify your email and finish creating your account."
    )
    return f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="margin:0;padding:0;background:#0a0f1e;font-family:'Segoe UI',system-ui,-apple-system,sans-serif;">
        <div style="max-width:480px;margin:40px auto;background:linear-gradient(135deg,#0f172a 0%,#1a1040 100%);border-radius:16px;overflow:hidden;border:1px solid rgba(99,102,241,0.3);">
            <!-- Header -->
            <div style="background:linear-gradient(135deg,#6366f1 0%,#8b5cf6 50%,#06b6d4 100%);padding:32px 24px;text-align:center;">
                <div style="font-size:36px;margin-bottom:8px;">🧪</div>
                <h1 style="margin:0;color:#ffffff;font-size:24px;font-weight:800;letter-spacing:-0.5px;">
                    MedReport <span style="color:#22d3ee;">Interpreter</span>
                </h1>
                <p style="margin:4px 0 0;color:rgba(255,255,255,0.85);font-size:13px;font-weight:600;">
                    Clinical Intelligence Platform
                </p>
            </div>
            
            <!-- Body -->
            <div style="padding:32px 28px;">
                <h2 style="color:#e2e8f0;font-size:18px;font-weight:700;margin:0 0 12px;">
                    {title}
                </h2>
                <p style="color:#94a3b8;font-size:14px;line-height:1.6;margin:0 0 24px;">
                    {instruction}
                </p>
                
                <!-- Code Box -->
                <div style="background:#000000;border:2px solid rgba(99,102,241,0.5);border-radius:12px;padding:20px;text-align:center;margin-bottom:24px;">
                    <div style="font-size:36px;font-weight:800;letter-spacing:12px;color:#ffffff;font-family:'Courier New',monospace;">
                        {code}
                    </div>
                </div>
                
                <p style="color:#64748b;font-size:12px;line-height:1.5;margin:0 0 8px;">
                    ⏱ This code expires in <strong style="color:#e2e8f0;">10 minutes</strong>.
                </p>
                <p style="color:#64748b;font-size:12px;line-height:1.5;margin:0;">
                    If you didn't request this code, you can safely ignore this email.
                </p>
            </div>
            
            <!-- Footer -->
            <div style="padding:16px 28px;border-top:1px solid rgba(99,102,241,0.15);text-align:center;">
                <p style="color:#475569;font-size:11px;margin:0;">
                    MedReport Interpreter — Educational medical report analysis tool.
                    <br>Not a substitute for professional medical advice.
                </p>
            </div>
        </div>
    </body>
    </html>
    """


def send_verification_email(to_email: str, code: str, purpose: str = "signup") -> bool:
    """
    Sends a verification code email via Resend API.
    Returns True if email was successfully delivered, False if fallback to console.
    """
    api_key = settings.resend_api_key

    if not api_key or api_key.startswith("re_placeholder"):
        logger.warning("[EMAIL] No Resend API key configured; verification email was not sent")
        return False

    try:
        resend.api_key = api_key

        params: resend.Emails.SendParams = {
            "from": "MedReport Interpreter <onboarding@resend.dev>",
            "to": [to_email],
            "subject": "Your MedReport Interpreter password reset code" if purpose == "password_reset" else "Verify your MedReport Interpreter email",
            "html": _build_otp_html(code, to_email, purpose),
        }

        result = resend.Emails.send(params)
        logger.info(f"[EMAIL] Verification code sent to {to_email} — ID: {result.get('id', 'unknown')}")
        return True

    except Exception as e:
        logger.error(f"[EMAIL] Failed to send email to {to_email}: {e}")
        return False
