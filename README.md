# Warehouse Management System — UI

Full-stack **5×5 Automated Shuttle Warehouse Management System** built with **React + TypeScript + Tailwind CSS** (this repository) and **Django REST Framework** ([warehouse-management-api](https://github.com/shagun199/warehouse-management-api)).

- **Architecture & Decisions**: [DESIGN.md](./DESIGN.md)
- **AI Workflow & Verification**: [AI_USAGE.md](./AI_USAGE.md)
- **API Setup Guide**: [Warehouse-Management-API README](https://github.com/shagun199/warehouse-management-api#readme)

## Repositories & Hosted Services

- **UI Repository**: https://github.com/shagun199/warehouse-management-ui
- **API Repository**: https://github.com/shagun199/warehouse-management-api
- **Hosted UI URL**: https://warehouse-management-ui-two.vercel.app
- **Hosted Login URL**: https://warehouse-management-ui-two.vercel.app/login
- **Hosted API URL**: https://warehouse-management-api-boel.onrender.com

## Supported Runtimes

- **Node.js**: `>=20.0.0` (tested on `v26.13.1`, npm `11.20.0`)
- **Python (API)**: `3.12` (tested on `3.12.16`)
- **Browser (E2E)**: Playwright Chromium

## Local Setup & Execution

### 1. Start the Backend API

See the [API README](https://github.com/shagun199/warehouse-management-api#readme) for full backend instructions:

```bash
# Inside warehouse-management-api
python -m venv .venv
source .venv/bin/activate          # Windows PowerShell: .\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# Export EVAL_* credentials and optional SQLITE_PATH
python manage.py migrate --noinput
python manage.py seed_demo
python manage.py runserver 127.0.0.1:8000 --noreload
```

### 2. Install & Start the Frontend UI

```bash
# Inside warehouse-management-ui
npm install
npm start
```

`npm start` launches Vite honoring `HOST` (default `127.0.0.1`) and `PORT` (default `5173`), and reads the backend URL from `VITE_API_BASE_URL`, `REACT_APP_API_BASE_URL`, or `API_BASE_URL` (default `http://127.0.0.1:8000`).

## Environment Variables

See [`.env.example`](./.env.example) for placeholder examples:

| Variable | Purpose | Default |
| --- | --- | --- |
| `VITE_API_BASE_URL` / `API_BASE_URL` / `REACT_APP_API_BASE_URL` | Backend API base URL | `http://127.0.0.1:8000` |
| `HOST` | Dev server bind host | `127.0.0.1` |
| `PORT` | Dev server port | `5173` |
| `UI_BASE_URL` / `BASE_URL` | Target UI URL for Playwright tests | `http://127.0.0.1:5173` |
| `PLAYWRIGHT_JSON_OUTPUT_FILE` | Full Playwright JSON report path | `playwright-report.json` |
| `EVAL_ADMIN_USERNAME`, `EVAL_ADMIN_PASSWORD` | Seeded Admin credentials for Playwright | *(required for tests)* |
| `EVAL_AUDITOR_USERNAME`, `EVAL_AUDITOR_PASSWORD` | Seeded Auditor credentials for Playwright | *(required for tests)* |
| `EVAL_TECHNICIAN_USERNAME`, `EVAL_TECHNICIAN_PASSWORD` | Seeded Technician credentials for Playwright | *(required for tests)* |

## Demo Accounts

Hosted demo usernames (passwords are submitted separately and never stored in Git):

| Role | Hosted Username | Capabilities |
| --- | --- | --- |
| Admin | `demo_admin` | All workflows + user management |
| Auditor | `demo_auditor` | Read-only floor map, shuttle status, 7-day analytics |
| Technician | `demo_technician` | Floor map, shuttle status, Load & Unload pallets |

## Automated Tests & Results

### Frontend End-to-End Tests (Playwright / Chromium)

With both the API and UI servers running and the six `EVAL_*` variables set:

```bash
npm test
```

Latest recorded run (`playwright test` against local Django + Vite):

- **Result**: **3 passed** (`18.1s`), 0 failed, 0 skipped
- **Coverage**:
  1. Technician Load/Unload workflow (including 3.5s poll-persistence check in the Load dialog) + 5-second multi-session sync to an open Auditor session (`E5` state transition `FREE -> OCCUPIED -> FREE`).
  2. Auditor 7-day dashboard, shuttle status (`SH-01`), and RBAC route restriction (`/users` blocked for Auditor).
  3. Admin user creation, role assignment (`TECHNICIAN -> AUDITOR`), mobile (`375×812`) warehouse grid overflow check, and user access removal.
- **JSON Report**: Generated via `PLAYWRIGHT_JSON_OUTPUT_FILE` (verified at `playwright-report.json`, 7,062 bytes).

### Backend Unit & Integration Tests

```bash
# Inside warehouse-management-api
python manage.py test -v 2
```

- **Result**: **7 passed** (`26.529s`), 0 failed.

## Known Limitations

- Free-tier hosted API instances may experience cold-start latency after idle sleep.
- Multi-session map updates rely on 3-second active-tab polling rather than WebSockets.
- Shuttle telemetry is database-backed and read-only without physical hardware simulation.
