"""
MedReport Interpreter — FastAPI application entry point.

Registers all routes, middleware, CORS, rate limiting, and error handling.
Provides GET /health and mounts /api/v1/* routes.
Initializes Supabase database connection on startup.
"""

import logging
import os
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.auth import ensure_database_ready
from app.config import settings
from app.rate_limit import RateLimitExceeded, _rate_limit_exceeded_handler, limiter
from app.routers import admin, analyze, auth, reports, users

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Startup and shutdown events."""
    logger.info(f"[START] MedReport Interpreter API - environment: {settings.environment}")
    logger.info(f"[AI]    Gemini: {'Configured OK' if settings.gemini_api_key else 'NOT CONFIGURED (mock mode)'}")
    logger.info(f"[EMAIL] Resend: {'Configured OK' if settings.resend_api_key else 'NOT CONFIGURED (console fallback)'}")

    # Initialize database
    try:
        from app.database import init_database
        db_ready = await init_database()
        from app.auth import set_database_mode
        set_database_mode(db_ready)
        if db_ready:
            logger.info("[DB]    Supabase PostgreSQL: Connected ✓")
        else:
            logger.warning("[DB]    Supabase: Not available — using in-memory fallback")
    except Exception as e:
        logger.warning(f"[DB]    Database init failed: {e} — using in-memory fallback")
        from app.auth import set_database_mode
        set_database_mode(False)

    yield
    logger.info("[STOP]  MedReport Interpreter API shutting down")


# ── App factory ───────────────────────────────────────────────────────────────
app = FastAPI(
    title="MedReport Interpreter API",
    description=(
        "Medical diagnostic report plain-English decoder. "
        "Educational tool — never diagnoses or recommends treatment."
    ),
    version="2.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# ── Security Headers & Load Balancer Middleware ────────────────────────────────
@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    """Inject industry standard enterprise security and privacy headers."""
    if os.getenv("VERCEL") and settings.environment != "test":
        await ensure_database_ready()
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
    forwarded_proto = request.headers.get("x-forwarded-proto", "").split(",")[0].strip().lower()
    if request.url.scheme == "https" or forwarded_proto == "https":
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response

# ── Middleware ─────────────────────────────────────────────────────────────────
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)  # type: ignore

# Parse CORS origins (support comma-delimited list for staging/production domains, stripping trailing slashes)
configured_origins = [o.strip().rstrip("/") for o in settings.allowed_origin.split(",") if o.strip()]
default_origins = ["http://localhost:3000", "http://127.0.0.1:3000", "http://localhost:8000"]
all_origins = list(set(configured_origins + default_origins))

app.add_middleware(
    CORSMiddleware,
    allow_origins=all_origins,
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:[0-9]+)?$",
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)


# ── Global error handler ──────────────────────────────────────────────────────
@app.exception_handler(Exception)
async def global_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
    logger.error(f"Unhandled exception: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={"code": "INTERNAL_ERROR", "message": "Something went wrong. Please try again."},
    )


# ── Root & Health check (Vercel / Cloud / Load Balancer Ready) ────────────────
@app.get("/", tags=["System"])
@limiter.exempt
async def root_status():
    """Root status endpoint confirming the FastAPI service is live."""
    return {
        "status": "ok",
        "service": "medreport-interpreter-api",
        "version": "2.0.0",
        "health": "/health",
        "docs": "/docs",
    }


@app.get("/health", tags=["System"])
@limiter.exempt
async def health_check():
    """Health check endpoint for load balancers and uptime monitoring."""
    from datetime import UTC, datetime

    from app.auth import _USE_DATABASE
    return {
        "status": "ok",
        "service": "medreport-interpreter-api",
        "version": "2.0.0",
        "environment": settings.environment,
        "timestamp": datetime.now(UTC).isoformat(),
        "database": "supabase" if _USE_DATABASE else "in-memory",
        "email": "resend" if settings.resend_api_key else "console",
        "ai": "gemini" if settings.gemini_api_key else "mock",
    }


# ── API v1 routes ─────────────────────────────────────────────────────────────
app.include_router(analyze.router, prefix="/api/v1", tags=["Analysis"])
app.include_router(auth.router, prefix="/api/v1", tags=["Auth"])
app.include_router(reports.router, prefix="/api/v1", tags=["Reports"])
app.include_router(users.router, prefix="/api/v1", tags=["Users"])
app.include_router(admin.router, prefix="/api/v1", tags=["Admin"])


@app.get("/api/v1/categories", tags=["System"])
async def get_categories():
    """Returns dynamic report categories derived from all active biomarkers (built-in + admin created)."""
    from app.normalizer import get_all_biomarkers
    biomarkers = get_all_biomarkers()

    display_map = {
        "cbc": ("Blood reports", "Droplets"),
        "urinalysis": ("Urine reports", "FlaskConical"),
        "metabolic": ("Metabolic panel", "Activity"),
        "lipid": ("Lipid profile", "Heart"),
        "liver": ("Liver function", "Layers"),
        "thyroid": ("Thyroid panel", "Zap"),
        "cardiac": ("Cardiac panel", "Heart"),
        "coagulation": ("Coagulation panel", "Activity"),
        "iron study": ("Iron study", "Activity"),
        "kidney": ("Kidney panel", "Microscope"),
        "electrolytes": ("Electrolytes", "Activity"),
    }

    seen = set()
    category_list = []

    for b in biomarkers:
        cat_raw = b.category or "General"
        cat_key = cat_raw.strip().lower()
        if cat_key not in seen:
            seen.add(cat_key)
            label, icon = display_map.get(cat_key, (f"{cat_raw} panel", "Activity"))
            category_id = "blood" if cat_key == "cbc" else ("urine" if cat_key == "urinalysis" else cat_key.replace(" ", "-"))
            category_list.append({
                "id": category_id,
                "category": cat_raw,
                "label": label,
                "icon": icon,
            })

    return {"categories": category_list}


@app.get("/api/v1/me", tags=["Auth"])
async def get_me_alias(me=Depends(auth.get_me)):
    return me
