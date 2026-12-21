# Local Setup Guide (Localhost + File-Saved SQLite Database)

DealerOS runs completely on your local machine using a persistent SQLite database file (`instance/two_wheeler_dev.db`) — no external PostgreSQL or cloud services required.

## Quick Start (One Command)

```bash
chmod +x start_local.sh
./start_local.sh
```

- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:5000/api/v1
- **Swagger Docs:** http://localhost:5000/api/docs
- **Local Database File:** `instance/two_wheeler_dev.db` (auto-created, auto-upgraded, and auto-seeded on first run; all changes persist on disk across restarts)

## Manual Start (Two Terminals)

### 1. Backend (Flask + SQLite)
```bash
source .venv/bin/activate
export FLASK_ENV=development
export DATABASE_URL=sqlite:///two_wheeler_dev.db
python run.py
```

### 2. Frontend (React + Vite)
```bash
cd frontend
npm install   # first time only
VITE_API_BASE_URL=http://localhost:5000/api/v1 npm run dev
```

## Demo Accounts (Auto-Seeded)
- **Super Admin:** `ADM-000001` / `AdminPass123!`
- **Verified Dealer A:** `DLR-ALPHA1` / `DealerPass123!`
- **Verified Dealer B:** `DLR-BETA02` / `DealerPass123!`

## Backing Up or Resetting Your Local Database
- **Backup:** Copy `instance/two_wheeler_dev.db` anywhere safe.
- **Reset:** Stop the backend and delete `instance/two_wheeler_dev.db`; it will be recreated and re-seeded automatically on next startup.
