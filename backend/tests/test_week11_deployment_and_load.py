"""
Week 11 — Cloud Deployment Readiness, Reverse-Proxy Security & Load Benchmark Tests.
"""

from __future__ import annotations

import pathlib

from fastapi.testclient import TestClient

from app.main import app
from tools.load_test import summarize_stage

client = TestClient(app)


class TestCloudDeploymentReadiness:
    def test_forwarded_https_enables_hsts_header(self):
        res = client.get("/health", headers={"X-Forwarded-Proto": "https"})
        assert res.status_code == 200
        assert res.headers.get("strict-transport-security") == "max-age=31536000; includeSubDomains"

    def test_health_probe_exempt_from_rate_limit(self):
        for _ in range(35):
            res = client.get("/health")
            assert res.status_code == 200
        data = res.json()
        assert data["status"] == "ok"
        assert "environment" in data
        assert "database" in data

    def test_deployment_manifests_present(self):
        repo_root = pathlib.Path(__file__).resolve().parents[2]
        assert (repo_root / "render.yaml").is_file()
        assert (repo_root / "DEPLOYMENT.md").is_file()
        assert (repo_root / "backend" / "Dockerfile").is_file()
        assert (repo_root / "backend" / ".dockerignore").is_file()
        assert (repo_root / "backend" / "vercel.json").is_file()
        assert (repo_root / "backend" / ".vercelignore").is_file()
        assert (repo_root / "frontend" / "vercel.json").is_file()

        vercel_cfg = (repo_root / "backend" / "vercel.json").read_text(encoding="utf-8")
        assert '"app/main.py"' in vercel_cfg
        assert '"rewrites"' not in vercel_cfg

        reqs = (repo_root / "backend" / "requirements.txt").read_text(encoding="utf-8")
        assert "pymupdf" in reqs
        assert "PyJWT" in reqs
        assert "slowapi" in reqs

    def test_serverless_runtime_paths(self, monkeypatch):
        from app.storage import is_serverless_runtime

        monkeypatch.setenv("VERCEL", "1")
        assert is_serverless_runtime() is True
        monkeypatch.delenv("VERCEL", raising=False)


class TestLoadBenchmarkMetrics:
    def test_summarize_stage_computes_percentiles_and_rps(self):
        latencies = [10.0, 20.0, 30.0, 40.0, 100.0]
        statuses = [200, 200, 201, 429, 200]
        res = summarize_stage("GET /health", latencies, statuses, duration_seconds=0.5, concurrency=5)
        assert res.total_requests == 5
        assert res.ok_2xx == 4
        assert res.rate_limited_429 == 1
        assert res.errors == 0
        assert res.rps == 10.0
        assert res.p50_ms == 30.0
        assert res.p95_ms >= 88.0
        assert res.max_ms == 100.0

    def test_storage_sync_cache_invalidates_on_write(self):
        from app.storage import ReportStorage

        store = ReportStorage()
        store._user_sync_at["u-test"] = 999999999.0
        store._all_sync_at = 999999999.0
        rec = store.create_report("u-test", "lab.pdf", "application/pdf", b"%PDF-1.4", sync_db=False)
        assert "u-test" not in store._user_sync_at
        assert store._all_sync_at == 0.0
        assert store.delete_report(rec.report_id, "u-test", sync_db=False) is not None

