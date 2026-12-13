"""
Tests for Admin Biomarker addition and runtime normalizer updates.
Verifies that newly added tests (e.g., Ferritin, D-Dimer) are immediately recognized
without changing backend code.
"""

import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.main import app
from app.normalizer import normalize, reload_biomarkers
from app.storage import storage

client = TestClient(app)


@pytest.fixture
def admin_headers():
    login_res = client.post("/api/v1/auth/login", json={
        "email": settings.admin_email,
        "password": settings.admin_password,
    })
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_admin_add_biomarker_and_normalize(admin_headers):
    prior_deleted = storage._read_deleted_biomarkers()
    # 1. Add new biomarker via Admin API
    payload = {
        "name": "D-Dimer Quantitative",
        "category": "Coagulation",
        "unit": "ng/mL",
        "description": "Fragment indicative of fibrin degradation and thrombosis",
        "source_url": "https://medlineplus.gov/lab-tests/d-dimer-test/",
        "aliases": ["D-Dimer", "D Dimer", "FDP Quantitative", "DDimer"],
    }

    res = client.post(
        "/api/v1/admin/biomarkers",
        headers=admin_headers,
        json=payload,
    )
    assert res.status_code == 201
    data = res.json()
    assert data["message"] == "Biomarker created."
    assert data["biomarker"]["name"] == "D-Dimer Quantitative"
    bio_id = data["biomarker"]["id"]

    try:
        # 2. Verify normalizer immediately maps the printed alias
        match = normalize("D Dimer")
        assert match.biomarker is not None
        assert match.biomarker.name == "D-Dimer Quantitative"
        assert match.biomarker.category == "Coagulation"

        # 3. Verify normalizer matches second alias case-insensitively
        match2 = normalize("fdp quantitative")
        assert match2.biomarker is not None
        assert match2.biomarker.name == "D-Dimer Quantitative"

        # 4. Update biomarker via Admin PUT endpoint and verify normalizer picks up updated alias
        upd_res = client.put(
            f"/api/v1/admin/biomarkers/{bio_id}",
            headers=admin_headers,
            json={"aliases": ["D-Dimer", "D Dimer", "UpdatedDDimerAlias"], "unit": "ug/L"},
        )
        assert upd_res.status_code == 200
        match_updated = normalize("UpdatedDDimerAlias")
        assert match_updated.biomarker is not None
        assert match_updated.biomarker.unit == "ug/L"

        # 5. Remove biomarker via Admin DELETE endpoint
        del_res = client.delete(
            f"/api/v1/admin/biomarkers/{bio_id}",
            headers=admin_headers,
        )
        assert del_res.status_code == 200
        assert "removed from catalog" in del_res.json()["message"]

        # 6. Verify normalizer no longer matches the removed biomarker
        match3 = normalize("D Dimer")
        assert match3.biomarker is None or match3.biomarker.name != "D-Dimer Quantitative"
    finally:
        storage._write_deleted_biomarkers(prior_deleted)
        reload_biomarkers()
