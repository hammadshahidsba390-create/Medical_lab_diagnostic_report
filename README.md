# MedReport Interpreter — Medical Diagnostic Report Plain-English Decoder
**Project ID:** PTUT-PRJ-058

A modern full-stack web application that allows patients and caregivers to upload laboratory diagnostic reports (PDF / images), automatically extract test biomarkers, evaluate values deterministically against printed reference ranges, provide AI-powered plain-English explanations, and generate printable consultation checklists for their doctor.

> **Clinical Disclaimer:** This application is strictly educational and never provides medical diagnoses or prescriptive treatment recommendations.

---

## Architecture & Technology Stack

| Layer | Technology | Key Functionality |
|---|---|---|
| **Frontend** | Next.js 15/16 (App Router, TypeScript) | Responsive UI, interactive report review, history, admin dashboard |
| **Backend** | FastAPI (Python 3.11+, Pydantic v2) | REST API, deterministic rule engine, JWT authentication, file ingestion |
| **Database** | Supabase (PostgreSQL + RLS) | User accounts, report records, doctor checklists, audit logs |
| **AI Provider** | Google Gemini API (`gemini-1.5-flash`) | Contextual educational explanations with lexical safety filtering |
| **Email Service** | Resend API / SMTP | Live 6-digit OTP delivery |

---

## Project Structure

```
labreport-ai/
├── .github/workflows/    GitHub Actions CI/CD pipeline
├── backend/              FastAPI Python backend
│   ├── app/              Core application logic (routers, rule engine, explainer, auth)
│   ├── tests/            Pytest automated test suite
│   └── tools/            Synthetic lab report generator with ground truth
├── frontend/             Next.js TypeScript web application
│   └── src/app/          App router pages (Landing, Login, Signup, Upload, History, Admin)
├── supabase/migrations/  Database initialization schema
└── data/synthetic/       Synthetic test reports for testing
```

---

## Quickstart

### 1. Backend Setup
```bash
cd backend
python -m venv venv
# On Windows:
.\venv\Scripts\activate
# On Linux/macOS:
source venv/bin/activate

python -m pip install -r requirements.txt -r requirements-dev.txt
# PowerShell alternative that always uses this project's virtual environment:
.\venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001
```
Interactive API Documentation is available at: [http://127.0.0.1:8001/docs](http://127.0.0.1:8001/docs)

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### 3. Automated Tests
```bash
cd backend
python -m pytest -v
```

---

## Safety & Clinical Governance Rules

1. **Deterministic Rule Engine:** Clinical status (`low`, `normal`, `high`) is calculated strictly by deterministic mathematical range parsers against the report's printed bounds. The LLM is never permitted to set or mutate a flag.
2. **Lexical Safety Filter:** Every generated explanation is passed through a strict lexical filter that checks for prohibited diagnostic or prescriptive words (`you have`, `diagnose`, `prescription`, `cure`, `treatment`). Any violation triggers an immediate fallback to a safe neutral educational template.
3. **Mandatory Disclaimer:** Displayed on every screen, export, and API payload.
4. **Data Privacy:** Uploaded report images are purged immediately upon row confirmation.

---

## Demo Credentials

- **Standard User:** `demo@labreport.ai` / `User123!`
- **Administrator:** `admin@labreport.ai` / `Admin123!`
- Local development signup and sign-in use email and password without OTP.
- Production deployments, including Render (`RENDER=true`), require a fresh email code for new account signup. Other hosts can enable this with `ENVIRONMENT=production`. Returning users sign in with email and password only.
- Forgot Password uses an email code to reset the password. Configure a working Resend or SMTP provider for production email delivery.
