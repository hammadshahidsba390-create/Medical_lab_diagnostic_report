"""
Week 11 — Concurrent Load & Performance Benchmark Tool for LabReport AI.

Runs async concurrent HTTP traffic against live FastAPI backend and Next.js frontend
endpoints, measuring throughput (RPS) and latency percentiles (p50, p95, p99).
"""

from __future__ import annotations

import argparse
import asyncio
import json
import math
import statistics
import time
from collections import Counter
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

import httpx

SAMPLE_ANALYZE_PAYLOAD = {
    "rows": [
        {"name": "Hemoglobin", "value": "13.8", "unit": "g/dL", "reference_range": "12.0 - 16.0"},
        {"name": "SGPT", "value": "62", "unit": "U/L", "reference_range": "7 - 56"},
        {"name": "FBS", "value": "118", "unit": "mg/dL", "reference_range": "70 - 100"},
        {"name": "WBC", "value": "6.5", "unit": "x10^3/uL", "reference_range": "4.5 - 11.0"},
        {"name": "Platelets", "value": "230", "unit": "x10^3/uL", "reference_range": "150 - 450"},
    ]
}


@dataclass
class StageResult:
    stage: str
    total_requests: int
    concurrency: int
    duration_seconds: float
    rps: float
    ok_2xx: int
    rate_limited_429: int
    errors: int
    avg_ms: float
    p50_ms: float
    p95_ms: float
    p99_ms: float
    max_ms: float


def _percentile(sorted_vals: list[float], pct: float) -> float:
    if not sorted_vals:
        return 0.0
    if len(sorted_vals) == 1:
        return round(sorted_vals[0], 2)
    rank = (pct / 100.0) * (len(sorted_vals) - 1)
    lo = math.floor(rank)
    hi = math.ceil(rank)
    if lo == hi:
        return round(sorted_vals[lo], 2)
    weight = rank - lo
    return round(sorted_vals[lo] * (1 - weight) + sorted_vals[hi] * weight, 2)


def summarize_stage(
    stage: str,
    latencies_ms: list[float],
    status_codes: list[int],
    duration_seconds: float,
    concurrency: int,
) -> StageResult:
    """Compute throughput and latency distribution metrics from raw trial timings."""
    sorted_lat = sorted(latencies_ms)
    counts = Counter(status_codes)
    ok_2xx = sum(count for code, count in counts.items() if 200 <= code < 300)
    rate_limited_429 = counts.get(429, 0)
    errors = sum(count for code, count in counts.items() if code == 0 or code >= 400 and code != 429)
    total = len(status_codes)
    safe_duration = max(duration_seconds, 0.0001)

    return StageResult(
        stage=stage,
        total_requests=total,
        concurrency=concurrency,
        duration_seconds=round(duration_seconds, 3),
        rps=round(total / safe_duration, 2),
        ok_2xx=ok_2xx,
        rate_limited_429=rate_limited_429,
        errors=errors,
        avg_ms=round(statistics.mean(sorted_lat), 2) if sorted_lat else 0.0,
        p50_ms=_percentile(sorted_lat, 50.0),
        p95_ms=_percentile(sorted_lat, 95.0),
        p99_ms=_percentile(sorted_lat, 99.0),
        max_ms=round(max(sorted_lat), 2) if sorted_lat else 0.0,
    )


async def run_stage(
    client: httpx.AsyncClient,
    stage: str,
    method: str,
    url: str,
    total_requests: int,
    concurrency: int,
    json_body: dict[str, Any] | None = None,
    headers: dict[str, str] | None = None,
) -> StageResult:
    """Execute concurrent requests against a single HTTP endpoint and summarize timings."""
    semaphore = asyncio.Semaphore(concurrency)
    latencies: list[float] = []
    statuses: list[int] = []

    async def _one_request() -> None:
        async with semaphore:
            t0 = time.perf_counter()
            code = 0
            try:
                resp = await client.request(method, url, json=json_body, headers=headers)
                code = resp.status_code
            except Exception:
                code = 0
            elapsed_ms = (time.perf_counter() - t0) * 1000.0
            latencies.append(elapsed_ms)
            statuses.append(code)

    started = time.perf_counter()
    await asyncio.gather(*(_one_request() for _ in range(total_requests)))
    duration = time.perf_counter() - started
    return summarize_stage(stage, latencies, statuses, duration, concurrency)


async def run_load_suite(
    base_url: str,
    frontend_url: str,
    concurrency: int,
    requests_per_stage: int,
    email: str | None = None,
    password: str | None = None,
) -> dict[str, Any]:
    """Run all Week 11 concurrent load scenarios and return structured benchmark results."""
    base = base_url.rstrip("/")
    fe = frontend_url.rstrip("/") if frontend_url else ""
    results: list[StageResult] = []

    limits = httpx.Limits(max_connections=max(concurrency * 2, 20), max_keepalive_connections=concurrency)
    async with httpx.AsyncClient(timeout=15.0, limits=limits) as client:
        # Warm-up call
        await client.get(f"{base}/health")

        results.append(
            await run_stage(client, "Backend GET /health", "GET", f"{base}/health", requests_per_stage, concurrency)
        )
        results.append(
            await run_stage(
                client,
                "Backend GET /api/v1/categories",
                "GET",
                f"{base}/api/v1/categories",
                requests_per_stage,
                concurrency,
            )
        )
        results.append(
            await run_stage(
                client,
                "Rule Engine POST /api/v1/analyze",
                "POST",
                f"{base}/api/v1/analyze",
                requests_per_stage,
                concurrency,
                json_body=SAMPLE_ANALYZE_PAYLOAD,
            )
        )

        if email and password:
            login_resp = await client.post(
                f"{base}/api/v1/auth/login",
                json={"email": email, "password": password},
            )
            if login_resp.status_code == 200:
                token = login_resp.json()["access_token"]
                auth_headers = {"Authorization": f"Bearer {token}"}
                results.append(
                    await run_stage(
                        client,
                        "Auth Read GET /api/v1/reports",
                        "GET",
                        f"{base}/api/v1/reports",
                        min(requests_per_stage, 120),
                        concurrency,
                        headers=auth_headers,
                    )
                )

        if fe:
            results.append(
                await run_stage(client, "Frontend GET /", "GET", f"{fe}/", requests_per_stage, concurrency)
            )
            results.append(
                await run_stage(client, "Frontend GET /upload", "GET", f"{fe}/upload", requests_per_stage, concurrency)
            )

    total_errors = sum(r.errors for r in results)
    max_p95 = max((r.p95_ms for r in results), default=0.0)
    passed = total_errors == 0 and max_p95 < 2000.0
    return {
        "passed": passed,
        "concurrency": concurrency,
        "requests_per_stage": requests_per_stage,
        "total_errors": total_errors,
        "max_p95_ms": max_p95,
        "stages": [asdict(r) for r in results],
    }


def _print_report(report: dict[str, Any]) -> None:
    print(f"\nLabReport AI Load Benchmark (concurrency={report['concurrency']}, requests/stage={report['requests_per_stage']})")
    print("-" * 102)
    print(f"{'Stage':<34} {'Total':>6} {'2xx':>6} {'429':>5} {'Err':>5} {'RPS':>8} {'p50(ms)':>9} {'p95(ms)':>9} {'p99(ms)':>9}")
    print("-" * 102)
    for s in report["stages"]:
        print(
            f"{s['stage']:<34} {s['total_requests']:>6} {s['ok_2xx']:>6} "
            f"{s['rate_limited_429']:>5} {s['errors']:>5} {s['rps']:>8.1f} "
            f"{s['p50_ms']:>9.2f} {s['p95_ms']:>9.2f} {s['p99_ms']:>9.2f}"
        )
    print("-" * 102)
    status_label = "PASS" if report["passed"] else "FAIL"
    print(f"Summary: {status_label} | total_errors={report['total_errors']} | worst_p95={report['max_p95_ms']:.2f} ms")


def main() -> int:
    parser = argparse.ArgumentParser(description="Concurrent load & performance benchmark for LabReport AI.")
    parser.add_argument("--base-url", default="http://127.0.0.1:8001")
    parser.add_argument("--frontend-url", default="")
    parser.add_argument("--concurrency", type=int, default=25)
    parser.add_argument("--requests", type=int, default=200)
    parser.add_argument("--email", default="")
    parser.add_argument("--password", default="")
    parser.add_argument("--out-json", default="")
    args = parser.parse_args()

    report = asyncio.run(
        run_load_suite(
            base_url=args.base_url,
            frontend_url=args.frontend_url,
            concurrency=args.concurrency,
            requests_per_stage=args.requests,
            email=args.email or None,
            password=args.password or None,
        )
    )
    _print_report(report)
    if args.out_json:
        Path(args.out_json).write_text(json.dumps(report, indent=2), encoding="utf-8")
    return 0 if report["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
