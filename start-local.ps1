# Quanto & Thari ERP Local Launcher (Backend + Frontend)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Starting Quanto FastAPI backend on http://127.0.0.1:8000 ..." -ForegroundColor Cyan
$apiProc = Start-Process -FilePath "$root\quanto-api\.venv\Scripts\python.exe" `
  -ArgumentList "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000", "--reload" `
  -WorkingDirectory "$root\quanto-api" -PassThru

Write-Host "Starting Quanto React frontend on http://localhost:5173/#/submenusub_wh ..." -ForegroundColor Green
Write-Host "OpenAPI docs: http://127.0.0.1:8000/docs" -ForegroundColor Yellow

try {
  Set-Location "$root\quanto-web"
  npm run dev -- --port 5173
} finally {
  if ($apiProc -and !$apiProc.HasExited) {
    Stop-Process -Id $apiProc.Id -Force -ErrorAction SilentlyContinue
  }
}

