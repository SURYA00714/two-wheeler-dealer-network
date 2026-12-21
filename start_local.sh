#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

PYTHON_BIN="$ROOT_DIR/.venv/bin/python"
if [[ ! -x "$PYTHON_BIN" ]]; then
  PYTHON_BIN="$(command -v python3)"
fi

export FLASK_ENV=development
export DATABASE_URL="sqlite:///two_wheeler_dev.db"
export CORS_ORIGINS="http://localhost:5173,http://127.0.0.1:5173"
export PORT="${PORT:-5000}"

cleanup() {
  echo ""
  echo "Stopping local DealerOS servers..."
  [[ -n "${BACK_PID:-}" ]] && kill "$BACK_PID" 2>/dev/null || true
  [[ -n "${FRONT_PID:-}" ]] && kill "$FRONT_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "Starting DealerOS Backend (SQLite file: instance/two_wheeler_dev.db) on http://localhost:${PORT}"
"$PYTHON_BIN" run.py &
BACK_PID=$!

echo "Starting DealerOS Frontend on http://localhost:5173"
(
  cd "$ROOT_DIR/frontend"
  VITE_API_BASE_URL="http://localhost:${PORT}/api/v1" npm run dev -- --host localhost --port 5173
) &
FRONT_PID=$!

wait "$BACK_PID" "$FRONT_PID"
