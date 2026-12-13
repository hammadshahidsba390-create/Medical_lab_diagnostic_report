"""
Week 10 — Automated Security Audit & Extended Module Coverage Tests.
Covers OWASP Top 10 protections (magic bytes, IDOR, privilege escalation, JWT expiry,
rate limiting, CORS/security headers) and low-coverage extraction/explainer/email/db paths.
"""

from __future__ import annotations

import io
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from jose import jwt

from app import database, email_service
from app.auth import (
    create_access_token,
    get_optional_user,
    hash_password,
    verify_password,
)
from app.config import settings
from app.explainer import gemini_explainer
from app.extractor import ai_extractor, extract_report, image_extractor, pdf_extractor
from app.main import app
from app.rate_limit import _rate_limit_exceeded_handler
from app.schemas import UserRole

client = TestClient(app)


@pytest.fixture
def patient_a_headers():
    token = create_access_token(
        user_id="sec-patient-a-001",
        email="sec-patient-a@labreport.ai",
        role=UserRole.user,
    )
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def patient_b_headers():
    token = create_access_token(
        user_id="sec-patient-b-002",
        email="sec-patient-b@labreport.ai",
        role=UserRole.user,
    )
    return {"Authorization": f"Bearer {token}"}


class TestSecurityAudit:
    def test_security_headers_present_on_responses(self):
        res = client.get("/health")
        assert res.status_code == 200
        assert res.headers.get("x-content-type-options") == "nosniff"
        assert res.headers.get("x-frame-options") == "DENY"
        assert res.headers.get("x-xss-protection") == "1; mode=block"
        assert res.headers.get("referrer-policy") == "strict-origin-when-cross-origin"
        assert "geolocation=()" in res.headers.get("permissions-policy", "")

    def test_cors_preflight_restricts_methods_and_headers(self):
        res = client.options(
            "/api/v1/reports",
            headers={
                "Origin": "http://localhost:3000",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "Authorization,Content-Type",
            },
        )
        assert res.status_code == 200
        allow_methods = res.headers.get("access-control-allow-methods", "")
        assert "*" not in allow_methods
        assert "POST" in allow_methods
        allow_headers = res.headers.get("access-control-allow-headers", "")
        assert "Authorization" in allow_headers or "authorization" in allow_headers.lower()

    def test_upload_rejects_empty_file_422(self, patient_a_headers):
        files = {"file": ("empty.pdf", io.BytesIO(b""), "application/pdf")}
        res = client.post("/api/v1/reports", headers=patient_a_headers, files=files, data={"category": "blood"})
        assert res.status_code == 422
        assert res.json()["detail"]["code"] == "EMPTY_FILE"

    def test_upload_rejects_spoofed_magic_bytes_415(self, patient_a_headers):
        spoofed_html = {"file": ("xss.pdf", io.BytesIO(b"<html><script>alert(1)</script></html>"), "application/pdf")}
        res_html = client.post("/api/v1/reports", headers=patient_a_headers, files=spoofed_html, data={"category": "blood"})
        assert res_html.status_code == 415
        assert res_html.json()["detail"]["code"] == "INVALID_FILE_TYPE"

        spoofed_exe = {"file": ("payload.png", io.BytesIO(b"MZ\x90\x00\x03\x00\x00\x00"), "image/png")}
        res_exe = client.post("/api/v1/reports", headers=patient_a_headers, files=spoofed_exe, data={"category": "blood"})
        assert res_exe.status_code == 415

    def test_upload_rejects_extension_signature_mismatch_415(self, patient_a_headers):
        png_magic = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR"
        files = {"file": ("disguised.pdf", io.BytesIO(png_magic), "application/pdf")}
        res = client.post("/api/v1/reports", headers=patient_a_headers, files=files, data={"category": "blood"})
        assert res.status_code == 415
        assert res.json()["detail"]["code"] == "FILE_SIGNATURE_MISMATCH"

    def test_upload_rejects_oversized_file_413(self, patient_a_headers, monkeypatch):
        monkeypatch.setattr(settings, "max_upload_mb", 0)
        files = {"file": ("huge.pdf", io.BytesIO(b"%PDF-1.4 payload"), "application/pdf")}
        res = client.post("/api/v1/reports", headers=patient_a_headers, files=files, data={"category": "blood"})
        assert res.status_code == 413
        assert res.json()["detail"]["code"] == "FILE_TOO_LARGE"

    def test_upload_sanitizes_path_traversal_filename(self, patient_a_headers):
        files = {"file": ("../../etc/passwd.pdf", io.BytesIO(b"%PDF-1.4 Hemoglobin 13.5 g/dL 12.0 - 16.0"), "application/pdf")}
        up = client.post("/api/v1/reports", headers=patient_a_headers, files=files, data={"category": "blood"})
        assert up.status_code == 201
        rid = up.json()["report_id"]

        hist = client.get("/api/v1/reports", headers=patient_a_headers)
        matching = [r for r in hist.json()["reports"] if r["id"] == rid]
        assert matching
        assert ".." not in (matching[0]["filename"] or "")
        assert "/" not in (matching[0]["filename"] or "")
        assert matching[0]["filename"] == "passwd.pdf"

        client.delete(f"/api/v1/reports/{rid}", headers=patient_a_headers)

    def test_idor_blocked_across_all_report_endpoints(self, patient_a_headers, patient_b_headers):
        files = {"file": ("private.pdf", io.BytesIO(b"%PDF-1.4 Hemoglobin 10.5 g/dL 12.0 - 16.0"), "application/pdf")}
        up = client.post("/api/v1/reports", headers=patient_a_headers, files=files, data={"category": "blood"})
        assert up.status_code == 201
        rid = up.json()["report_id"]

        confirm = client.put(
            f"/api/v1/reports/{rid}/rows",
            headers=patient_a_headers,
            json={"rows": [{"raw_name": "Hemoglobin", "value_text": "10.5", "unit": "g/dL", "range_text": "12.0 - 16.0"}]},
        )
        assert confirm.status_code == 200

        # Patient B must receive 404 on every object-level endpoint for Patient A's report
        assert client.get(f"/api/v1/reports/{rid}", headers=patient_b_headers).status_code == 404
        assert (
            client.put(
                f"/api/v1/reports/{rid}/rows",
                headers=patient_b_headers,
                json={"rows": [{"raw_name": "Hemoglobin", "value_text": "10.5", "unit": "g/dL", "range_text": "12.0 - 16.0"}]},
            ).status_code
            == 404
        )
        assert client.post(f"/api/v1/reports/{rid}/explain", headers=patient_b_headers).status_code == 404
        assert client.get(f"/api/v1/reports/{rid}/checklist", headers=patient_b_headers).status_code == 404
        assert client.delete(f"/api/v1/reports/{rid}", headers=patient_b_headers).status_code == 404

        assert client.delete(f"/api/v1/reports/{rid}", headers=patient_a_headers).status_code == 200

    def test_tampered_and_expired_jwt_rejected_401(self):
        expired_token = jwt.encode(
            {"sub": "u-1", "email": "x@y.com", "role": "user", "exp": datetime.now(UTC) - timedelta(hours=1)},
            settings.supabase_jwt_secret,
            algorithm="HS256",
        )
        wrong_sig_token = jwt.encode(
            {"sub": "u-1", "email": "x@y.com", "role": "user", "exp": datetime.now(UTC) + timedelta(hours=1)},
            "completely-wrong-secret-key",
            algorithm="HS256",
        )
        for bad in (expired_token, wrong_sig_token, "not-a-jwt"):
            res = client.get("/api/v1/me", headers={"Authorization": f"Bearer {bad}"})
            assert res.status_code == 401

    def test_clerk_sync_blocks_admin_escalation_and_unverified_tokens(self, monkeypatch):
        # 1. Admin email MUST ALWAYS be blocked with 403
        admin_res = client.post(
            "/api/v1/auth/clerk-sync",
            json={"clerk_id": "user_fake_admin", "email": settings.admin_email, "name": "Attacker"},
        )
        assert admin_res.status_code == 403
        assert admin_res.json()["detail"]["code"] == "ADMIN_PASSWORD_REQUIRED"

        # 2. When clerk_secret_key is configured, require valid Clerk token
        monkeypatch.setattr(settings, "clerk_secret_key", "sk_test_configured_key")
        missing_tok = client.post(
            "/api/v1/auth/clerk-sync",
            json={"clerk_id": "user_123", "email": "clerk-user@labreport.ai"},
        )
        assert missing_tok.status_code == 401
        assert missing_tok.json()["detail"]["code"] == "CLERK_TOKEN_REQUIRED"

        bad_tok = client.post(
            "/api/v1/auth/clerk-sync",
            headers={"Authorization": "Bearer malformed.jwt.value"},
            json={"clerk_id": "user_123", "email": "clerk-user@labreport.ai"},
        )
        assert bad_tok.status_code == 401

    def test_rate_limit_handler_returns_429(self):
        from fastapi import Request

        from app.rate_limit import get_client_ip

        scope = {"type": "http", "method": "GET", "path": "/health", "headers": [(b"x-forwarded-for", b"203.0.113.5, 10.0.0.1")], "app": app}
        req = Request(scope)
        req.state.view_rate_limit = None
        assert get_client_ip(req) == "203.0.113.5"
        resp = _rate_limit_exceeded_handler(req, SimpleNamespace(detail="10 per 1 minute"))
        assert resp.status_code == 429


class TestExplainerCoverage:
    def test_forbidden_words_sanitized_to_educational_fallback(self):
        unsafe_ai_output = "This value indicates you have diabetes so I diagnose disease and prescribe insulin."
        sanitized = gemini_explainer._sanitize_explanation(
            unsafe_ai_output,
            "HbA1c",
            "8.2",
            "%",
            "4.0 - 5.6",
            "high",
            "",
        )
        for bad in gemini_explainer.FORBIDDEN_WORDS:
            assert bad not in sanitized.lower()
        assert "discuss" in sanitized.lower()

    def test_build_educational_explanation_all_flags(self):
        for flag in ("low", "high", "unknown", "normal"):
            text = gemini_explainer.build_educational_explanation(
                "Hemoglobin",
                "10.5",
                "g/dL",
                "12.0 - 16.0",
                flag,
            )
            assert "Hemoglobin" in text
            assert "10.5 g/dL" in text

    async def test_generate_explanation_failover_chain_and_batch(self, monkeypatch):
        monkeypatch.setattr(settings, "groq_api_key", "gsk_test_key")
        monkeypatch.setattr(settings, "gemini_api_key", "AIza_test_key")
        monkeypatch.setattr(settings, "open_router_api_key", "or_test_key")
        monkeypatch.setattr(gemini_explainer, "_groq_cooldown_until", 0.0)

        # Tier 1 Groq rate limits -> Tier 2 Gemini succeeds
        async def fake_post(url, payload, headers=None, timeout=10.0, client=None):
            if "groq.com" in url:
                return SimpleNamespace(status_code=429, json=lambda: {})
            if "generativelanguage.googleapis.com" in url:
                return SimpleNamespace(
                    status_code=200,
                    json=lambda: {
                        "candidates": [{"content": {"parts": [{"text": "Hemoglobin carries oxygen through blood cells."}]}}]
                    },
                )
            return SimpleNamespace(status_code=500, json=lambda: {})

        monkeypatch.setattr(gemini_explainer, "_post_json", fake_post)
        res_text = await gemini_explainer.generate_explanation(
            "Hemoglobin", "Hemoglobin", "13.2", "g/dL", "12.0 - 16.0", "normal"
        )
        assert "carries oxygen" in res_text

        # All providers fail -> OpenRouter succeeds then catalog fallback
        async def fake_post_openrouter(url, payload, headers=None, timeout=10.0, client=None):
            if "openrouter.ai" in url:
                return SimpleNamespace(
                    status_code=200,
                    json=lambda: {"choices": [{"message": {"content": "Platelets assist with normal clotting."}}]},
                )
            return SimpleNamespace(status_code=503, json=lambda: {})

        monkeypatch.setattr(gemini_explainer, "_post_json", fake_post_openrouter)
        rows = [
            {
                "raw_name": "Platelets",
                "canonical_name": "Platelets",
                "value_text": "200",
                "unit": "x10^3/uL",
                "range_text": "150 - 450",
                "flag": "normal",
            },
            {
                "raw_name": "WBC",
                "value_text": "6.0",
                "unit": "x10^3/uL",
                "range_text": "4.5 - 11.0",
                "flag": "normal",
                "explanation": "Already cached explanation",
            },
        ]
        await gemini_explainer.generate_explanations_batch(rows)
        assert "clotting" in rows[0]["explanation"]
        assert rows[1]["explanation"] == "Already cached explanation"


class TestExtractorCoverage:
    def test_clean_json_response_filters_metadata_and_parses_variants(self):
        raw = """```json
        [
          {"name": "Patient Name", "value": "Ali Khan"},
          {"name": "Doctor:", "value": "Dr. Ahmed"},
          {"test_name": "Hemoglobin", "result": "13.8", "units": "g/dL", "reference_interval": "12.0 - 16.0"},
          {"biomarker": "Glucose", "finding": "Absent", "normal_range": "Absent"}
        ]
        ```"""
        parsed = ai_extractor._clean_json_response(raw)
        assert len(parsed) == 2
        assert parsed[0]["name"] == "Hemoglobin"
        assert parsed[0]["reference_range"] == "12.0 - 16.0"
        assert parsed[1]["value"] == "Absent"
        assert ai_extractor._clean_json_response("not valid json") == []

    def test_extract_from_raw_text_and_vision_mocked_providers(self, monkeypatch):
        monkeypatch.setattr(settings, "groq_api_key", "gsk_test")
        monkeypatch.setattr(settings, "gemini_api_key", "gemini_test")
        monkeypatch.setattr(settings, "open_router_api_key", "or_test")

        # Test Groq raw text extraction
        def fake_req_groq(url, headers=None, json=None, timeout=15):
            if "groq.com" in url:
                return SimpleNamespace(
                    status_code=200,
                    json=lambda: {
                        "choices": [{"message": {"content": '[{"name": "WBC", "value": "7.2", "unit": "x10^3/uL", "reference_range": "4.5 - 11.0"}]'}}]
                    },
                )
            if "generativelanguage.googleapis.com" in url:
                return SimpleNamespace(
                    status_code=200,
                    json=lambda: {
                        "candidates": [{"content": {"parts": [{"text": '[{"name": "Hemoglobin", "value": "14.1", "unit": "g/dL", "reference_range": "12 - 16"}]'}]}}]
                    },
                )
            return SimpleNamespace(status_code=500, json=lambda: {})

        monkeypatch.setattr(ai_extractor.requests, "post", fake_req_groq)
        text_rows = ai_extractor.extract_from_raw_text("WBC 7.2 x10^3/uL 4.5 - 11.0")
        assert len(text_rows) == 1
        assert text_rows[0]["name"] == "WBC"

        vision_rows = ai_extractor.extract_with_vision(b"\x89PNG\r\n\x1a\nfake", mime_type="image/png")
        assert len(vision_rows) == 1
        assert vision_rows[0]["name"] == "Hemoglobin"
        assert ai_extractor.extract_from_raw_text("short") == []

    def test_extract_report_dispatch_and_image_pdf_fallbacks(self, monkeypatch):
        monkeypatch.setattr(pdf_extractor, "extract_from_raw_text", lambda _txt: [])
        monkeypatch.setattr(image_extractor, "extract_with_vision", lambda _b, _m="image/png": [])
        monkeypatch.setattr(image_extractor, "OCR_AVAILABLE", False)

        # Invalid image gracefully returns empty list when Vision and OCR unavailable
        assert extract_report(b"\xff\xd8\xff\xe0", "scan.jpg", "image/jpeg") == []
        assert extract_report(b"RIFF\x00\x00\x00\x00WEBP", "scan.webp", "image/webp") == []
        # Non-report binary returns empty list
        assert extract_report(b"random", "doc.txt", "text/plain") == []


class TestEmailDatabaseAndAuthHelpersCoverage:
    def test_email_service_html_and_send_paths(self, monkeypatch):
        signup_html = email_service._build_otp_html("123456", "user@example.com", "signup")
        reset_html = email_service._build_otp_html("654321", "user@example.com", "password_reset")
        assert "123456" in signup_html and "Verify your email" in signup_html
        assert "654321" in reset_html and "Reset your password" in reset_html

        monkeypatch.setattr(settings, "resend_api_key", "")
        assert email_service.send_verification_email("user@example.com", "123456") is False

        monkeypatch.setattr(settings, "resend_api_key", "re_live_mock_key")
        monkeypatch.setattr(email_service.resend.Emails, "send", lambda _params: {"id": "email_123"})
        assert email_service.send_verification_email("user@example.com", "123456") is True

        def fail_send(_params):
            raise RuntimeError("SMTP error")

        monkeypatch.setattr(email_service.resend.Emails, "send", fail_send)
        assert email_service.send_verification_email("user@example.com", "123456") is False

    async def test_database_client_and_init_fallback(self, monkeypatch):
        monkeypatch.setattr(database, "_client", None)
        monkeypatch.setattr(settings, "supabase_url", "https://placeholder.supabase.co")
        with pytest.raises(RuntimeError):
            database.get_supabase()
        assert await database.init_database() is False

        # Mock PGRST205 missing table error & healthy connection
        class FakeQuery:
            def __init__(self, should_fail=False):
                self.should_fail = should_fail

            def select(self, *_a):
                return self

            def limit(self, *_a):
                return self

            def execute(self):
                if self.should_fail:
                    raise RuntimeError("PGRST205 table missing")
                return SimpleNamespace(data=[{"id": "1"}])

        monkeypatch.setattr(database, "get_supabase", lambda: SimpleNamespace(table=lambda _t: FakeQuery(True)))
        assert await database.init_database() is False

        monkeypatch.setattr(database, "get_supabase", lambda: SimpleNamespace(table=lambda _t: FakeQuery(False)))
        assert await database.init_database() is True

    async def test_password_hashing_get_optional_user_and_categories(self):
        pw_hash, salt = hash_password("Secret99!")
        assert verify_password("Secret99!", pw_hash, salt) is True
        assert verify_password("WrongPass!", pw_hash, salt) is False
        assert verify_password("Secret99!", "not-valid-b64", salt) is False
        assert await get_optional_user(None) is None

        cats = client.get("/api/v1/categories")
        assert cats.status_code == 200
        assert len(cats.json()["categories"]) > 0
