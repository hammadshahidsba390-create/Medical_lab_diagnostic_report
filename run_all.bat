@echo off
echo ===================================================
echo Starting MedReport Interpreter - Clinical Diagnostic Platform
echo ===================================================
echo [1/2] Starting FastAPI Backend on http://localhost:8001 ...
start "MedReport Interpreter - Backend API" cmd /k "cd /d "%~dp0backend" && .\venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload"

echo [2/2] Starting Next.js Frontend on http://localhost:3000 ...
start "MedReport Interpreter - Next.js UI" cmd /k "cd /d "%~dp0frontend" && npm run dev"

echo.
echo ===================================================
echo Both servers are now running!
echo Access the website at: http://localhost:3000
echo Admin Portal at:       http://localhost:3000/admin
echo API Documentation at:  http://localhost:8001/docs
echo ===================================================
