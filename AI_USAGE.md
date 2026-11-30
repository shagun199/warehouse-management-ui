# AI Usage & Verification Summary

## Tools Used

- **Antigravity (Gemini)**: Assisted with architecture design, Django REST Framework backend implementation, React + TypeScript + Tailwind UI implementation, Playwright end-to-end test authoring, and drafting documentation.

## Tasks Supported

1. **Backend (`warehouse-management-api`)**:
   - Scaffolded Django 5.2 + DRF + SimpleJWT configuration with `SQLITE_PATH` precedence and `DATABASE_URL` support.
   - Implemented models (`User`, `WarehouseLocation`, `Pallet`, `Shuttle`, `PalletMovement`, `DailyOccupancySnapshot`), `VersionedJWTAuthentication`, RBAC permission classes, transactional Load/Unload services, idempotent `seed_demo` command, `evaluation.json`, and 7 automated Django tests.
2. **Frontend (`warehouse-management-ui`)**:
   - Scaffolded Vite + React 18 + TypeScript + Tailwind CSS with `HOST`/`PORT` and `VITE_API_BASE_URL` / `REACT_APP_API_BASE_URL` / `API_BASE_URL` mapping.
   - Built JWT auth context with automatic refresh, responsive mobile/desktop layout, 5×5 warehouse map with 3-second polling and accessible indicators, Load/Unload workflows, Shuttle Status page, Auditor Dashboard (7-day stacked bar chart + searchable pallets + movement log), Admin User Management, and Playwright tests.

## Verification & Concrete Corrections Made

Every generated component was checked locally by running the actual build, database migrations, seeding, and test suites:

- **WhiteNoise Static Directory Warning**: Running `python manage.py test` surfaced a `UserWarning` when `staticfiles/` did not exist yet; resolved by creating `STATIC_ROOT` on startup in `config/settings.py`.
- **`SQLITE_PATH` & Idempotent Seeding**: Verified `python manage.py migrate --noinput` and `python manage.py seed_demo` against an isolated `SQLITE_PATH` file and wrote `SeedDemoCommandTests` to confirm repeated seeding updates demo accounts without duplicating users or wiping non-demo inventory.
- **TypeScript Dependency Pinning**: `npm install` initially failed on `@types/react-dom@^18.3.11` (`ETARGET`); corrected to `^18.3.0` and verified `tsc -b && vite build` succeeded cleanly.
- **Playwright Trace Race on Windows**: Initial Playwright run completed all API/UI interactions but hit a Windows `ENOENT` error closing manually created `browser.newContext()` traces with `trace: 'retain-on-failure'`; set `trace: 'off'` (retaining `screenshot: 'only-on-failure'`) and re-ran `npm test` against live Django + Vite servers.
- **Final Verified Test Runs**:
  - Backend: `python manage.py test -v 2` — **7/7 passed** (`19.070s`).
  - Frontend build: `npm run build` (`tsc -b && vite build`) — exited `0`.
  - E2E suite: `npm test` (`playwright test` on Chromium) — **3/3 passed** (`23.4s`) with `playwright-report.json` generated.

## Remaining Uncertainty

- Hosted cloud deployment (Render/Vercel/PostgreSQL) has not been executed yet; live HTTPS cold-start behavior and cross-origin CORS headers against the production URLs remain to be smoke-tested once deployed.
