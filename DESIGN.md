# System Design — Warehouse Management System

## 1. Interpretation of the Brief

The application models a **5×5 automated shuttle warehouse floor** (`A`–`E` columns, `1`–`5` rows):

- **`A1` (Transfer Point)** is strictly transient: pallets are palletized at `A1` on Load and returned to `A1` on Unload, exiting warehouse stock immediately without a separate tray-clear step. `A1` cannot store pallets.
- **`A2`–`E5` (24 Storage Locations)** each hold at most **one pallet** at a time.
- **Immediate completion**: Shuttle transfers complete atomically inside a single database transaction rather than simulating physical motion delays.

## 2. Architecture & Data Relationships

- **Frontend (`warehouse-management-ui`)**: React 18, TypeScript, React Router v6, Tailwind CSS, Lucide icons, and Playwright E2E tests. Communicates exclusively with the DRF API over HTTPS/JSON using JWT bearer tokens.
- **Backend (`warehouse-management-api`)**: Django 5.2 + Django REST Framework + SimpleJWT + `django-cors-headers`. Uses SQLite (`SQLITE_PATH`) for local evaluation and PostgreSQL (`DATABASE_URL`) for hosted deployment.

### Core Database Models

| Model | Purpose | Key Constraints / Relationships |
| --- | --- | --- |
| `User` | Custom auth user with `role` (`ADMIN`, `AUDITOR`, `TECHNICIAN`) and `token_version` | `token_version` increments on password reset, role change, or deactivation to immediately invalidate active JWTs |
| `WarehouseLocation` | 25 fixed cells (`A1`–`E5`) | Unique `code`; `is_transfer_point=True` only on `A1` |
| `Pallet` | Stored or unloaded pallet inventory record | `OneToOneField` to `WarehouseLocation` (`null=True` once unloaded); partial unique constraints on `pallet_number` and `barcode` where `status='STORED'` |
| `Shuttle` | Database-backed shuttle telemetry (`identifier`, `status`, `battery_percentage`) | Seeded as `SH-01` (`IDLE`, `88%`) |
| `PalletMovement` | Immutable `LOAD` / `UNLOAD` audit log | Stores snapshot `performed_by_username` so audit trails stay readable if a user is later removed |
| `DailyOccupancySnapshot` | Daily storage occupancy record | Unique `date`; `occupied_count` (0–24), `total_capacity` (24), `load_count`, `unload_count` |

## 3. Workflows & Role-Based Access Control (RBAC)

Permissions are enforced both in DRF (`warehouse/permissions.py`) and reflected in UI navigation/route guards (`src/components/Layout.tsx`, `src/App.tsx`):

| Capability | Admin | Auditor | Technician |
| --- | --- | --- | --- |
| Login, Warehouse Map, Pallet Details, Shuttle Status | Yes | Yes | Yes |
| Load & Unload Pallets | Yes | No (`403`) | Yes |
| Auditor Dashboard & 7-Day History | Yes | Yes | No (`403`) |
| User Management (create, role assign, password reset, remove) | Yes | No (`403`) | No (`403`) |

### Multi-Session Synchronization

`WarehouseMapPage` polls `GET /api/warehouse/` every **3 seconds** while the browser tab is visible (and refreshes immediately on window focus and after local Load/Unload actions), ensuring changes from other sessions appear well within the **5-second** requirement.

## 4. Validation, Failure Handling & Safeguards

- **Transfer Point Guard**: Backend rejects any Load or Unload targeting `A1` with `400 Bad Request`; UI keeps `A1` out of the destination dropdown and visually distinguishes it with an amber dashed border and `TRANSFER` badge.
- **Atomic Occupancy & Uniqueness**: `load_pallet()` and `unload_pallet()` run inside `transaction.atomic()` with `select_for_update()`, preventing double-loading into an occupied slot (`409 Conflict`) or duplicate active `pallet_number`/`barcode` (`409 Conflict`). Partial unique constraints allow reusing a pallet number or barcode after a pallet has been unloaded from stock.
- **Non-Color Accessibility**: Every cell displays explicit text (`FREE`, `OCCUPIED`, `TRANSFER`) and an icon alongside green/red/amber styling.
- **Admin Self-Lockout Protection**: The backend blocks an Admin from deactivating, demoting, or deleting their own active account (`400 Bad Request`), and the UI disables those controls on the current user's row.
- **Session Revocation**: Because JWTs are stateless by default, `VersionedJWTAuthentication` checks `token_version` against the database on every request and refresh, so password resets, role changes, and account removals take effect immediately without breaking concurrent logins by the same user across different sessions.

## 5. Historical 7-Day Occupancy Chart Definition

The Auditor Dashboard chart displays a rolling **7-day window ending today** (`today - 6` through `today`):

- **Historical days (`today - 6` .. `today - 1`)**: Seeded once on a fresh database by `python manage.py seed_demo` with deterministic end-of-day occupancy counts (`[5, 7, 6, 9, 11, 10]` out of `24`) and daily load/unload totals.
- **Today (`today`)**: Always synchronized with the **live count of `STORED` pallets** in the database (`sync_today_snapshot()`), updated atomically on every Load and Unload operation (`occupied_count + free_count = 24`).
- **Idempotency**: Re-running `seed_demo` updates `EVAL_*` demo users without duplicating accounts or overwriting existing pallets and snapshots.

## 6. Trade-offs & Deferred Work

- **3s Polling vs. WebSockets**: Polling is simpler, stateless across free-tier PaaS restarts, and comfortably meets the 5-second update SLA; WebSockets (`Django Channels` + Redis) were deferred as unnecessary infrastructure for a 25-cell floor.
- **JWT in `localStorage` vs. HttpOnly Cookies**: Chosen to support separate hosted UI and API origins reliably on free static/PaaS hosts without third-party cookie blocking; XSS risk is mitigated by React escaping and short-lived access tokens + `token_version` revocation.
- **Custom Responsive Bar Chart**: Built directly with Tailwind/HTML bars rather than adding a heavy charting library, keeping bundle size small and Playwright DOM assertions deterministic.
