# DealerOS — Two-Wheeler Dealer Network & Inter-Dealer Inventory Management System

A production-engineered B2B platform connecting independently registered two-wheeler dealerships to manage physical motorcycle and scooter inventory, discover partner stock, exchange inquiries, and execute atomic inter-dealer vehicle transfers.

## Strict Scope
- **Included:** Complete two-wheelers (motorcycles, scooters, electric two-wheelers), 1-to-1 physical unit tracking by unique chassis & engine numbers, 4-side vehicle photography (`FRONT`, `BACK`, `LEFT`, `RIGHT`), verified partner discovery, inquiries, atomic inter-dealer transfer lifecycle, analytics, and deterministic stock matching/pricing suggestions.
- **Excluded:** Spare parts, cars, retail customer sales, servicing, insurance, and financing.

---

## Tech Stack

### Backend
- **Framework:** Python 3.12+, Flask 3.1 (Application Factory + Blueprints)
- **Database & ORM:** SQLAlchemy 2.x, Flask-Migrate (Alembic), PostgreSQL (Neon) / SQLite (dev & isolated tests)
- **Auth & Security:** Flask-JWT-Extended (access + rotating/revocable refresh tokens), Werkzeug password hashing, RBAC (`SUPER_ADMIN`, `VERIFIED_DEALER`, `PENDING_DEALER`), Flask-Limiter, `X-Idempotency-Key` replay protection
- **Validation & Docs:** Marshmallow, Flasgger (`/api/docs`)
- **Testing & Serving:** Pytest (`pytest-cov`), Gunicorn

### Frontend (`frontend/`)
- **Core:** React 18, TypeScript, Vite 5
- **UI & Design System:** Tailwind CSS, Radix UI primitives (`Dialog`, `DropdownMenu`, `Tabs`), `shadcn/ui`-style components, **AMOLED Black** dark mode (with Light mode toggle), Sonner toasts
- **Data & Forms:** TanStack Query, TanStack Table v8, React Hook Form, Zod, Recharts, Lucide React

### Zero-Cost Deployment
- **Frontend:** Vercel Hobby (`frontend/vercel.json`)
- **Backend:** Render Free Web Service (`render.yaml`)
- **Database:** Neon Free PostgreSQL
- **Vehicle Images:** Cloudinary Free Tier (with `mock` adapter for local dev & tests)

---

## Key Features
1. **Branded Experience:** Official two-dealer handshake identity (`frontend/public/assets/brand/dealer-network-logo.webp`), branded splash screen, and AMOLED Black / Light themes.
2. **Role-Based Access Control:** Single `SUPER_ADMIN` command center (verify/reject dealerships, suspend/reactivate accounts, resolve disputed transfers, inspect audit logs) + `VERIFIED_DEALER` & `PENDING_DEALER` isolation.
3. **4-Side Motorcycle Upload:** Multi-section form with auto-populated dealer info and 2×2 `FRONT`, `BACK`, `LEFT`, `RIGHT` image uploader; backend enforces all 4 sides before publishing (`DRAFT → AVAILABLE`).
4. **Atomic Inter-Dealer Transfers:** `REQUESTED → APPROVED → IN_TRANSIT → COMPLETED` (plus `REJECTED`, `CANCELLED`, `DISPUTED`) with `SELECT ... FOR UPDATE` row locking, partial unique index preventing double reservations, and atomic ownership transfer.
5. **Analytics & Stock Matching:** Real-time DB-computed KPIs, manufacturer & dealer distributions, monthly transfer stats, deterministic partner stock matching, and non-mutating price suggestions.

---

## Quick Start (Local Development)

### Backend
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
FLASK_APP=run.py flask db upgrade
FLASK_APP=run.py flask seed
python run.py
```
Swagger UI: `http://localhost:5000/api/docs`

### Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
App URL: `http://localhost:5173`

### Seeded Development Accounts (`flask seed`)
| Role | Dealer ID | Password |
| :--- | :--- | :--- |
| `SUPER_ADMIN` | `ADM-000001` | `AdminPass123!` |
| `VERIFIED_DEALER` (A) | `DLR-ALPHA1` | `DealerPass123!` |
| `VERIFIED_DEALER` (B) | `DLR-BETA02` | `DealerPass123!` |
| `PENDING_DEALER` | `DLR-PEND03` | `DealerPass123!` |

---

## Verification

### Backend Tests
```bash
.venv/bin/pytest -v
```
All **14 Pytest tests** pass against an isolated in-memory SQLite database.

### Frontend Production Build
```bash
cd frontend
npm run build
```
TypeScript (`tsc -b`) and Vite production bundling succeed with **0 errors**.

---

## Documentation
- [Local Setup Guide](docs/LOCAL_SETUP.md)
- [Testing Guide](docs/TESTING_GUIDE.md)
- [Deployment Guide](docs/DEPLOYMENT_GUIDE.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Postman Collection](docs/TwoWheelerNetwork.postman_collection.json)
