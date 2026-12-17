# Cloud Deployment & Load Testing Guide (LabReport AI — PTUT-PRJ-058)

This guide covers deploying **both** the Next.js frontend and FastAPI backend completely free (`$0`, no credit card) on **Vercel**, alongside optional Render / Docker targets and load testing.

---

## 1. Supabase Database Setup (PostgreSQL)

Run all SQL migrations in your Supabase SQL Editor in exact order:
1. `supabase/migrations/001_init.sql` (users, reports, biomarkers, otp_codes, feedback + RLS policies)
2. `supabase/migrations/002_biomarkers.sql` (seeded catalog table)
3. `supabase/migrations/003_report_categories.sql` (`report_category` column + index on `reports`)

---

## 2. Deploy Both Backend & Frontend Free on Vercel ($0, No Credit Card)

Create **two Vercel projects** from the same GitHub repository (`main` branch):

### Project 1 — Backend API (`Root Directory: backend`)
1. Open Vercel Dashboard -> **Add New... -> Project** -> import `Medical_lab_diagnostic_report`.
2. Set **Root Directory** to `backend` (Vercel automatically uses `backend/vercel.json`, `backend/app/main.py`, and `backend/requirements.txt`).
3. Add Environment Variables (from `backend/.env`):
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`
   - `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPEN_ROUTER_API_KEY`
   - `RESEND_API_KEY` (required when running in Vercel Production)
   - `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY`
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD`
   - `ENVIRONMENT` = `production`
   - `MAX_UPLOAD_MB` = `10`
   - `ALLOWED_ORIGIN` = `http://localhost:3000` (updated right after Project 2 deploys)
4. Click **Deploy** and test `https://<your-backend>.vercel.app/health`.

### Project 2 — Frontend Web App (`Root Directory: frontend`)
1. In Vercel Dashboard -> **Add New... -> Project** -> import `Medical_lab_diagnostic_report` again.
2. Set **Root Directory** to `frontend` (`frontend/vercel.json`).
3. Add Environment Variables:
   - `NEXT_PUBLIC_API_URL` = `https://<your-backend>.vercel.app` (exact Backend Vercel URL, no trailing `/`)
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
4. Click **Deploy** and copy your live frontend URL (`https://<your-frontend>.vercel.app`).

### Connect CORS After Deploying Both
- Return to Vercel Project 1 (**Backend** -> **Settings -> Environment Variables**), update `ALLOWED_ORIGIN` to:
  `https://<your-frontend>.vercel.app,http://localhost:3000`
- Trigger a quick **Redeploy** on Project 1 so updated CORS takes effect.

---

## 3. Alternative Backend Targets (Render / Docker)

- **Render (`render.yaml`):** Connect repository root (`main` branch); uses `rootDir: backend`, `pip install -r requirements.txt`, `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, `healthCheckPath: /health`. *(Free tier may request temporary card verification depending on region/account.)*
- **Docker (`backend/Dockerfile`):**
  ```bash
  cd backend
  docker build -t labreport-backend .
  docker run -d -p 8001:8001 --env-file .env labreport-backend
  ```

---

## 4. Production Load & Stress Testing (`backend/tools/load_test.py`)

Run concurrent benchmarks locally or directly against deployed Vercel URLs:

```bash
cd backend
.\venv\Scripts\python.exe tools/load_test.py --base-url http://127.0.0.1:8001 --frontend-url http://127.0.0.1:3000 --concurrency 25 --requests 150
```
