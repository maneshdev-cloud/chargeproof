# One-command launcher for ChargeProof Backend (8008) + Frontend (3000)
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Starting ChargeProof FastAPI Live Bridge on http://127.0.0.1:8008 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root'; .\.venv\Scripts\python.exe -m uvicorn backend.main:app --reload --port 8008"

Write-Host "Starting ChargeProof Mission Control UI on http://127.0.0.1:3000 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root\frontend'; npm run dev"
