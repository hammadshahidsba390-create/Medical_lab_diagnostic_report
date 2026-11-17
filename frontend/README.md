# LabReport AI — Frontend Web Client

The patient-facing web application for LabReport AI, built with Next.js 15/16 App Router, TypeScript, and modern medical UI design systems.

## Key Routes
- `/` — Educational landing page with feature overview, clinical disclaimer, and architectural highlights.
- `/login` — Secure email/password and live 6-digit OTP authentication.
- `/upload` — Lab report ingestion (PDF / images), interactive table verification, deterministic range evaluation, and AI-powered plain-English explanations.
- `/history` — Secure patient report history with one-click viewing and deletion.
- `/admin` — Operational telemetry dashboard showing system throughput, success rates, and anonymized user feedback.

## Development

```bash
npm install
npm run dev
```

Runs the application locally at [http://localhost:3000](http://localhost:3000).

## Environment Variables

Configured via `.env.local`:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
NEXT_PUBLIC_API_URL=http://localhost:8000
```
