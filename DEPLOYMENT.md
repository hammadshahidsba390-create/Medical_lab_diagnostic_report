# Cloud Deployment & Load Testing Guide (LabReport AI — PTUT-PRJ-058)

This guide covers deploying the FastAPI backend (Render / Docker), Next.js frontend (Vercel), Supabase database migrations, and running concurrent load benchmarks.

---

## 1. Supabase Database Setup (PostgreSQL)

Run all SQL migrations in your Supabase SQL Editor in exact order:
1. `supabase/migrations/001_init.sql` (users, reports, biomarkers, otp_codes, feedback + RLS policies)
2. `supabase/migrations/002_biomarkers.sql` (seeded catalog table)
3. `supabase/migrations/003_report_categories.sql` (`report_category` column + index on `reports`)

---

## 2. Backend Cloud Deployment (Render or Docker)

### Option A: Render Blueprint (`render.yaml`)
1. Push branch `ui-redesign` (or merge to `main`) to GitHub.
2. In Render Dashboard -> **New +** -> **Blueprint**, select your GitHub repository.
3. Render automatically reads `render.yaml` (`rootDir: backend`, `healthCheckPath: /health`).
4. Set all secret environment variables shown in `backend/.env.example`:
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`
   - `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPEN_ROUTER_API_KEY`
   - `RESEND_API_KEY` (required when `ENVIRONMENT=production` / `RENDER=true`)
   - `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY`
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD`
   - `ALLOWED_ORIGIN` = your deployed Vercel URL (e.g. `https://labreport-ai.vercel.app`)

### Option B: Docker Container (`backend/Dockerfile`)
```bash
cd backend
docker build -t labreport-backend .
docker run -d -p 8001:8001 --env-file .env labreport-backend
```
Verify startup:
```bash
curl http://127.0.0.1:8001/health
```

---

## 3. Frontend Cloud Deployment (Vercel)

1. In Vercel Dashboard -> **Add New Project**, import your GitHub repository.
2. Set **Root Directory** to `frontend` (Vercel reads `frontend/vercel.json`).
3. Configure Environment Variables (see `frontend/.env.local.example`):
   - `NEXT_PUBLIC_API_URL` = your live Render backend URL (e.g. `https://labreport-ai-backend.onrender.com`)
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
4. Deploy, then add the live Vercel domain to `ALLOWED_ORIGIN` on Render and to your Clerk Authorized Domains.

---

## 4. Production Load & Stress Testing (`backend/tools/load_test.py`)

Start production servers cleanly (or point `--base-url` / `--frontend-url` at a deployed Render/Vercel host):

```bash
# Terminal 1: Production FastAPI backend
cd backend
.\venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001

# Terminal 2: Production Next.js frontend
cd frontend
npm run build
npm run start -- -p 3000

# Terminal 3: Run concurrent load benchmark (25 concurrent workers, 250 requests/stage)
cd backend
.\venv\Scripts\python.exe tools/load_test.py --base-url http://127.0.0.1:8001 --frontend-url http://127.0.0.1:3000 --concurrency 25 --requests 250
```
