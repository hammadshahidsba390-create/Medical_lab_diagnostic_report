"""
Tests for the /api/v1/analyze endpoint.

Tests the full API contract: valid input, flags, summary, disclaimer,
and invalid input handling.
"""

import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


class TestHealthCheck:
    def test_health_check(self):
        response = client.get("/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
        assert data["service"] == "labreport-ai-api"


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


class TestClerkOtpFlow:
    """Test Clerk-style OTP verification code endpoints."""

    def test_send_and_verify_code_flow(self):
        email = "clerktest@labreport.ai"
        # 1. Send code
        res_send = client.post("/api/v1/auth/send-code", json={"email": email})
        assert res_send.status_code == 200
        send_data = res_send.json()
        assert "demo_code" in send_data
        assert len(send_data["demo_code"]) == 6
        code = send_data["demo_code"]

        # 2. Verify with invalid code fails
        res_bad = client.post("/api/v1/auth/verify-code", json={"email": email, "code": "000000"})
        assert res_bad.status_code == 400

        # 3. Verify with correct code succeeds and returns access_token & profile
        res_ok = client.post("/api/v1/auth/verify-code", json={"email": email, "code": code})
        assert res_ok.status_code == 200
        auth_data = res_ok.json()
        assert "access_token" in auth_data
        assert auth_data["user"]["email"] == email

    def test_universal_demo_code(self):
        res = client.post("/api/v1/auth/verify-code", json={"email": "demotest@labreport.ai", "code": "123456"})
        assert res.status_code == 200
        assert "access_token" in res.json()

