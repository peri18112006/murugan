# Quanto & Thari ERP — Saved Session Notes (2026-12-07)

## Current State Summary

- **Company Name:** `SRI MURUGAN SILKS` (`Murugan Heritage` brand), License `4J2A3G-SGND8T-L6ATEM-9CHI6V`.
- **Reverse-Engineered Source (`newone/rea-main`):**
  - Built REA `7.0.0` (`scripts/rea.mjs`) under Node `v24.22.3`.
  - Captured **443 routes**, **402 HTML view templates** (`quanto-web/public/templates/clientside/`), Quanto's original CSS & fonts (`quanto-web/public/clientside/`), all **10 module cards and button tags** (`quanto-web/src/data/menuHtmlData.json`), and **231 / 243 controller schemas** (`quanto-web/public/data/controllersSchema.json`).
- **Frontend (`quanto-web` — React + TypeScript + Vite):**
  - Exact AdminLTE/Bootstrap shell: `src/components/MainLayout.tsx`, `src/pages/LoginPage.tsx`, `src/pages/MenuHubPage.tsx`, `src/index.css`, `index.html`.
  - Template + Controller + InfyGrid runtime for all 400+ screens: `src/engine/QuantoTemplatePage.tsx`, `src/engine/exprEval.ts`, `src/engine/InfyGridView.tsx`, `src/App.tsx`.
  - Store & API client: `src/store/quantoStore.tsx`, `src/api/client.ts`.
  - Latest build check: `npm run build` (`tsc -b && vite build`) exited `0` (`53 modules transformed`, built in `5.27s`).
- **Backend (`quanto-api` — FastAPI + SQLite + SQLAlchemy):**
  - Core Thari ERP endpoints & tests: `app/main.py`, `app/models.py`, `app/schemas.py`, `app/seed.py`, `app/billing.py`, `app/inventory.py`, `app/reports.py`, `app/auth.py`, `tests/test_thari_erp.py`.
  - Universal Quanto service & reference list bridge: `app/quanto_router.py` (`/quanto/ref/{ref_name}`, `/quanto/service/{service_name}/{action}` backed by `quanto_records` in SQLite).
  - Latest test check: `.\.venv\Scripts\python.exe -m pytest -v` -> `5 passed, 1 warning in 5.94s`.

## How to Run Locally Tomorrow

```powershell
cd C:\Users\peri\quanto
.\start-local.ps1
```

- **App Entry (Warehouse Hub):** `http://localhost:5173/#/submenusub_wh`
- **API Docs:** `http://127.0.0.1:8000/docs`
- **Demo Accounts:** `admin@svs` / `quanto@123` (`owner`), `accounts@svs` / `accounts@123` (`accountant`), `counter@svs` / `staff@123` (`staff`)

## Open / Next

- User will review pages tomorrow and share any specific screen bugs or formatting tweaks to resolve.

