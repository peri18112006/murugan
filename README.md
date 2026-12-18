# Quanto & Thari ERP — Local Setup Guide

This workspace contains the recreated **Quanto — Retailing Reinvented** web application (`quanto-web`) backed by the **Thari ERP** FastAPI + SQLite + SQLAlchemy API (`quanto-api`), built using REA reverse-engineering output from [newone/rea-main](newone/rea-main).

## 1. Quick Start (One Command)

From `C:\Users\peri\quanto`:

```powershell
.\start-local.ps1
```

Then open:
- **App (Warehouse Hub):** `http://localhost:5173/#/submenusub_wh`
- **Executive Dashboard:** `http://localhost:5173/#/home`
- **POS Billing:** `http://localhost:5173/#/SalesOffer`
- **Backend OpenAPI Docs:** `http://127.0.0.1:8000/docs`

## 2. Manual Two-Terminal Setup

### Terminal 1 — FastAPI + SQLite Backend (`quanto-api`)
```powershell
cd C:\Users\peri\quanto\quanto-api
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

### Terminal 2 — React + Vite Frontend (`quanto-web`)
```powershell
cd C:\Users\peri\quanto\quanto-web
npm run dev
```

## 3. Demo Users & Roles (Step 8 JWT Auth)

| Username | Password | Role | Reports Access (`/reports/*`) |
|---|---|---|---|
| `admin@svs` | `quanto@123` | `owner` | Allowed |
| `accounts@svs` | `accounts@123` | `accountant` | Allowed |
| `counter@svs` | `staff@123` | `staff` | Restricted (403) |

## 4. Run Backend Tests

```powershell
cd C:\Users\peri\quanto\quanto-api
.\.venv\Scripts\python.exe -m pytest -v
```

