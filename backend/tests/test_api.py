"""
Tests for the /api/v1/analyze endpoint.

Tests the full API contract: valid input, flags, summary, disclaimer,
and invalid input handling.
"""

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.routers import auth as auth_router

client = TestClient(app)


class TestHealthCheck:
    def test_health_check(self):
        response = client.get("/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
        assert data["service"] == "medreport-interpreter-api"


class TestAnalyzeEndpoint:
    """Test POST /api/v1/analyze."""

    def test_valid_input_returns_flags(self):
        response = client.post("/api/v1/analyze", json={
            "rows": [
                {"name": "Hemoglobin", "value": "14.0", "unit": "g/dL", "reference_range": "12.0 - 16.0"},
                {"name": "HbA1c", "value": "7.2", "unit": "%", "reference_range": "4.0 - 5.6"},
                {"name": "LDL", "value": "98", "unit": "mg/dL", "reference_range": "< 100"},
            ]
        })
        assert response.status_code == 200
        data = response.json()

        # Check results
        assert len(data["results"]) == 3

        # Hemoglobin 14.0 in 12-16 → normal
        assert data["results"][0]["flag"] == "normal"
        assert data["results"][0]["canonical_name"] == "Hemoglobin"

        # HbA1c 7.2 in 4.0-5.6 → high
        assert data["results"][1]["flag"] == "high"
        assert data["results"][1]["canonical_name"] == "HbA1c (Glycated Hemoglobin)"

        # LDL 98 < 100 → normal
        assert data["results"][2]["flag"] == "normal"

    def test_summary_counts(self):
        response = client.post("/api/v1/analyze", json={
            "rows": [
                {"name": "HGB", "value": "14.0", "reference_range": "12 - 16"},
                {"name": "FBS", "value": "130", "reference_range": "70 - 100"},
                {"name": "WBC", "value": "3.0", "reference_range": "4.5 - 11.0"},
            ]
        })
        data = response.json()
        summary = data["summary"]
        assert summary["total"] == 3
        assert summary["normal"] == 1
        assert summary["high"] == 1
        assert summary["low"] == 1

    def test_disclaimer_always_present(self):
        response = client.post("/api/v1/analyze", json={
            "rows": [{"name": "Test", "value": "5", "reference_range": "4 - 10"}]
        })
        data = response.json()
        assert "disclaimer" in data
        assert "educational" in data["disclaimer"].lower()
        assert "not a substitute" in data["disclaimer"].lower()

    def test_unknown_test_name(self):
        response = client.post("/api/v1/analyze", json={
            "rows": [{"name": "Xylophone Test", "value": "42", "reference_range": "10 - 50"}]
        })
        data = response.json()
        assert data["results"][0]["canonical_name"] is None
        assert data["results"][0]["flag"] == "normal"  # Still flags correctly

    def test_unknown_range(self):
        response = client.post("/api/v1/analyze", json={
            "rows": [{"name": "HGB", "value": "14.0", "reference_range": "normal"}]
        })
        data = response.json()
        assert data["results"][0]["flag"] == "unknown"

    def test_empty_rows_rejected(self):
        response = client.post("/api/v1/analyze", json={"rows": []})
        assert response.status_code == 422

    def test_missing_name_rejected(self):
        response = client.post("/api/v1/analyze", json={
            "rows": [{"name": "", "value": "5", "reference_range": "4 - 10"}]
        })
        assert response.status_code == 422

    def test_missing_value_rejected(self):
        response = client.post("/api/v1/analyze", json={
            "rows": [{"name": "HGB", "value": "", "reference_range": "4 - 10"}]
        })
        assert response.status_code == 422

    def test_sgpt_maps_to_alt(self):
        """Verify that common South Asian aliases work."""
        response = client.post("/api/v1/analyze", json={
            "rows": [{"name": "SGPT", "value": "45", "reference_range": "7 - 56"}]
        })
        data = response.json()
        assert data["results"][0]["canonical_name"] == "Alanine Aminotransferase"
        assert data["results"][0]["biomarker_id"] == "alt"

    def test_boundary_value_is_normal(self):
        """Boundary rule: value == boundary → normal."""
        response = client.post("/api/v1/analyze", json={
            "rows": [{"name": "HGB", "value": "12.0", "reference_range": "12.0 - 16.0"}]
        })
        data = response.json()
        assert data["results"][0]["flag"] == "normal"


class TestSignupAndPasswordResetCodes:
    """Local signup is password-only; production signup and reset use email codes."""

    def test_local_signup_and_login_use_email_and_password_only(self, monkeypatch):
        monkeypatch.setattr(auth_router, "_is_production", lambda: False)
        email = "local-signup@labreport.ai"

        config = client.get("/api/v1/auth/config")
        assert config.status_code == 200
        assert config.json()["signup_email_verification_required"] is False

        registration = client.post("/api/v1/auth/register", json={
            "email": email,
            "password": "Local1234!",
        })
        assert registration.status_code == 201
        assert client.post("/api/v1/auth/login", json={
            "email": email,
            "password": "Local1234!",
        }).status_code == 200

        # Local mode must not generate or expose signup codes.
        assert client.post("/api/v1/auth/send-code", json={"email": email}).status_code == 404

    def test_signup_code_cannot_be_used_as_a_login(self):
        email = "signup-code-not-login@labreport.ai"
        response = client.post("/api/v1/auth/send-code", json={"email": email})
        assert response.status_code == 200
        assert "demo_code" not in response.json()
        code = auth_router._OTP_STORE[email]["code"]
        assert len(code) == 6

        # The old passwordless endpoint is removed; code verification cannot issue a session.
        assert client.post("/api/v1/auth/verify-code", json={"email": email, "code": code}).status_code == 404

    def test_password_reset_is_single_use_and_updates_the_password(self):
        email = "reset-flow@labreport.ai"
        client.post("/api/v1/auth/send-code", json={"email": email})
        signup_code = auth_router._OTP_STORE[email]["code"]
        registered = client.post("/api/v1/auth/register", json={
            "email": email,
            "password": "Original123!",
            "otp_code": signup_code,
        })
        assert registered.status_code == 201

        reset_request = client.post("/api/v1/auth/forgot-password", json={"email": email})
        assert reset_request.status_code == 200
        reset_code = auth_router._OTP_STORE[email]["code"]
        assert len(reset_code) == 6

        reset = client.post("/api/v1/auth/reset-password", json={
            "email": email,
            "code": reset_code,
            "new_password": "Updated123!",
        })
        assert reset.status_code == 200

        assert client.post("/api/v1/auth/reset-password", json={
            "email": email,
            "code": reset_code,
            "new_password": "Another123!",
        }).status_code == 400
        assert client.post("/api/v1/auth/login", json={
            "email": email,
            "password": "Original123!",
        }).status_code == 401
        assert client.post("/api/v1/auth/login", json={
            "email": email,
            "password": "Updated123!",
        }).status_code == 200

    def test_unknown_reset_email_has_generic_response(self):
        response = client.post("/api/v1/auth/forgot-password", json={
            "email": "no-account@example.test",
        })
        assert response.status_code == 200
        assert "demo_code" not in response.json()
        assert "If an account exists" in response.json()["message"]

    def test_render_requires_a_live_email_provider(self, monkeypatch):
        monkeypatch.setenv("RENDER", "true")
        monkeypatch.setattr(auth_router, "send_verification_email", lambda *_args, **_kwargs: False)
        email = "render-no-provider@labreport.ai"
        response = client.post("/api/v1/auth/send-code", json={"email": email})
        assert response.status_code == 503
        assert response.json()["detail"]["code"] == "EMAIL_UNAVAILABLE"
        assert "demo_code" not in response.json()

        passwordless_login = client.post("/api/v1/auth/verify-code", json={"email": email, "code": "123456"})
        assert passwordless_login.status_code == 404

