# Local Setup Guide

## Backend
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
FLASK_APP=run.py flask db upgrade
python run.py
```
Swagger UI is available at `http://localhost:5000/api/docs`.

## Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Frontend runs at `http://localhost:5173`.
