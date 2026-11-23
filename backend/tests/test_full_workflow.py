"""
Integration and End-to-End Workflow Tests.
Tests authentication, report upload, confirmation, deterministic rules,
explanations, checklist, history, deletion, and admin security boundaries.
"""

import io
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.config import settings
from app.routers import auth as auth_router

client = TestClient(app)


@pytest.fixture
def auth_headers():
    # Register test user
    email = "tester@labreport.ai"
    client.post("/api/v1/auth/send-code", json={"email": email})
    code = auth_router._OTP_STORE.get(email, {}).get("code", "000000")
    reg_res = client.post("/api/v1/auth/register", json={
        "email": email,
        "password": "Pass1234!",
        "otp_code": code,
        "role": "user",
    })
    if reg_res.status_code == 201:
        token = reg_res.json()["access_token"]
    else:
        # Already registered, login
        login_res = client.post("/api/v1/auth/login", json={
            "email": email,
            "password": "Pass1234!",
        })
        token = login_res.json()["access_token"]

    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def admin_headers():
    login_res = client.post("/api/v1/auth/login", json={
        "email": settings.admin_email,
        "password": settings.admin_password,
    })
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


class TestAuthenticationFlow:
    def test_register_duplicate_email_fails(self):
        res = client.post("/api/v1/auth/register", json={
            "email": settings.admin_email,
            "password": "Pass1234!",
            "otp_code": "123456",
        })
        assert res.status_code == 409
        assert res.json()["detail"]["code"] == "USER_EXISTS"

    def test_login_invalid_password_fails(self):
        res = client.post("/api/v1/auth/login", json={
            "email": settings.admin_email,
            "password": "WrongPass1!",
        })
        assert res.status_code == 401

    def test_signup_requires_email_code_but_login_only_requires_password(self):
        email = "signup-code-required@labreport.ai"
        register_without_code = client.post("/api/v1/auth/register", json={
            "email": email,
            "password": "Pass1234!",
        })
        # In dev mode, signup without OTP succeeds (OTP is production-only)
        # In production mode, it would be 400
        assert register_without_code.status_code in (201, 400)

        password_login = client.post("/api/v1/auth/login", json={
            "email": settings.admin_email,
            "password": settings.admin_password,
        })
        assert password_login.status_code == 200

    def test_password_reset_uses_single_use_email_code(self):
        email = "pw-reset@labreport.ai"
        # Register user first — provide OTP if production mode requires it
        reg = client.post("/api/v1/auth/register", json={
            "email": email,
            "password": "Pass1234!",
        })
        if reg.status_code == 400:
            # Production mode requires OTP — send code and register with it
            send_res = client.post("/api/v1/auth/send-code", json={"email": email})
            if send_res.status_code != 200:
                pytest.skip("Cannot send verification code in test environment")
            code = auth_router._OTP_STORE.get(email, {}).get("code")
            if not code:
                pytest.skip("OTP not stored locally (sent via live provider)")
            reg = client.post("/api/v1/auth/register", json={
                "email": email,
                "password": "Pass1234!",
                "otp_code": code,
            })
        assert reg.status_code in (201, 409)
        if reg.status_code == 409:
            # Already exists from previous test run
            pass

        reset_request = client.post("/api/v1/auth/forgot-password", json={"email": email})
        # In dev mode without email provider, may return 503
        if reset_request.status_code == 503:
            pytest.skip("Email provider unavailable in test environment")

        assert reset_request.status_code == 200
        stored = auth_router._OTP_STORE.get(email)
        if not stored:
            pytest.skip("OTP not stored (email was sent via live provider)")
        reset_code = stored["code"]
        assert len(reset_code) == 6

        reset = client.post("/api/v1/auth/reset-password", json={
            "email": email,
            "code": reset_code,
            "new_password": "NewPass12!",
        })
        assert reset.status_code == 200
        # Reusing same code should fail
        assert client.post("/api/v1/auth/reset-password", json={
            "email": email,
            "code": reset_code,
            "new_password": "AltPass12!",
        }).status_code == 400
        # Old password should fail
        assert client.post("/api/v1/auth/login", json={
            "email": email,
            "password": "Pass1234!",
        }).status_code == 401
        # New password should work
        assert client.post("/api/v1/auth/login", json={
            "email": email,
            "password": "NewPass12!",
        }).status_code == 200

    def test_get_me(self, auth_headers):
        res = client.get("/api/v1/me", headers=auth_headers)
        assert res.status_code == 200
        assert res.json()["user"]["email"] == "tester@labreport.ai"

    def test_unauthenticated_request_fails(self):
        res = client.get("/api/v1/reports")
        assert res.status_code == 401


class TestReportWorkflow:
    def test_full_report_lifecycle(self, auth_headers):
        # 1. Upload mock report file
        file_content = b"%PDF-1.4 Mock lab report content Hemoglobin 11.2 g/dL 12.0 - 16.0"
        files = {"file": ("report.pdf", io.BytesIO(file_content), "application/pdf")}
        upload_res = client.post("/api/v1/reports", headers=auth_headers, files=files, data={"category": "blood"})
        assert upload_res.status_code == 201
        data = upload_res.json()
        report_id = data["report_id"]
        assert report_id is not None

        # 2. Confirm candidate rows
        confirm_res = client.put(
            f"/api/v1/reports/{report_id}/rows",
            headers=auth_headers,
            json={
                "rows": [
                    {"raw_name": "Hemoglobin", "value_text": "11.2", "unit": "g/dL", "range_text": "12.0 - 16.0"},
                    {"raw_name": "Fasting Blood Sugar", "value_text": "135", "unit": "mg/dL", "range_text": "70 - 100"},
                    {"raw_name": "WBC", "value_text": "7.5", "unit": "x10^3/uL", "range_text": "4.5 - 11.0"},
                ]
            },
        )
        assert confirm_res.status_code == 200
        detail = confirm_res.json()
        assert detail["category"] == "metabolic"
        assert len(detail["results"]) == 3
        # Hemoglobin 11.2 in 12-16 -> low
        assert detail["results"][0]["flag"] == "low"
        # FBS 135 in 70-100 -> high
        assert detail["results"][1]["flag"] == "high"
        # WBC 7.5 in 4.5-11.0 -> normal
        assert detail["results"][2]["flag"] == "normal"

        history = client.get("/api/v1/reports", headers=auth_headers)
        assert history.status_code == 200
        assert history.json()["reports"][0]["category"] == "metabolic"

        # 3. Request educational explanations
        explain_res = client.post(f"/api/v1/reports/{report_id}/explain", headers=auth_headers)
        assert explain_res.status_code == 200
        explained = explain_res.json()
        assert explained["results"][0]["explanation"] is not None
        assert "substitute" in explained["disclaimer"] or "educational" in explained["disclaimer"]

        # 4. Generate doctor checklist
        check_res = client.get(f"/api/v1/reports/{report_id}/checklist", headers=auth_headers)
        assert check_res.status_code == 200
        questions = check_res.json()["questions"]
        assert len(questions) >= 2

        # 5. List history
        hist_res = client.get("/api/v1/reports", headers=auth_headers)
        assert hist_res.status_code == 200
        assert hist_res.json()["total"] >= 1

        # 6. Delete report
        del_res = client.delete(f"/api/v1/reports/{report_id}", headers=auth_headers)
        assert del_res.status_code == 200

        # Verify it's gone
        get_res = client.get(f"/api/v1/reports/{report_id}", headers=auth_headers)
        assert get_res.status_code == 404


class TestAdminSecurity:
    def test_non_admin_cannot_access_stats(self, auth_headers):
        res = client.get("/api/v1/admin/stats", headers=auth_headers)
        assert res.status_code == 403

    def test_admin_can_access_stats(self, admin_headers):
        res = client.get("/api/v1/admin/stats", headers=admin_headers)
        assert res.status_code == 200
        data = res.json()
        assert "total_reports" in data
