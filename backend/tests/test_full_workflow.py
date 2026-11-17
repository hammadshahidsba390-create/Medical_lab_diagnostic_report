"""
Integration and End-to-End Workflow Tests.
Tests authentication, report upload, confirmation, deterministic rules,
explanations, checklist, history, deletion, and admin security boundaries.
"""

import io
import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


@pytest.fixture
def auth_headers():
    # Register test user
    email = "tester@labreport.ai"
    reg_res = client.post("/api/v1/auth/register", json={
        "email": email,
        "password": "Password123!",
        "role": "user",
    })
    if reg_res.status_code == 201:
        token = reg_res.json()["access_token"]
    else:
        # Already registered, login
        login_res = client.post("/api/v1/auth/login", json={
            "email": email,
            "password": "Password123!",
        })
        token = login_res.json()["access_token"]

    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def admin_headers():
    login_res = client.post("/api/v1/auth/login", json={
        "email": "admin@labreport.ai",
        "password": "Admin123!",
    })
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


class TestAuthenticationFlow:
    def test_register_duplicate_email_fails(self):
        res = client.post("/api/v1/auth/register", json={
            "email": "admin@labreport.ai",
            "password": "Password123!",
        })
        assert res.status_code == 409
        assert res.json()["detail"]["code"] == "USER_EXISTS"

    def test_login_invalid_password_fails(self):
        res = client.post("/api/v1/auth/login", json={
            "email": "admin@labreport.ai",
            "password": "WrongPassword",
        })
        assert res.status_code == 401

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
        upload_res = client.post("/api/v1/reports", headers=auth_headers, files=files)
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
        assert len(detail["results"]) == 3
        # Hemoglobin 11.2 in 12-16 -> low
        assert detail["results"][0]["flag"] == "low"
        # FBS 135 in 70-100 -> high
        assert detail["results"][1]["flag"] == "high"
        # WBC 7.5 in 4.5-11.0 -> normal
        assert detail["results"][2]["flag"] == "normal"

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
