"""Health check endpoint."""

from flask import jsonify
from sqlalchemy import text
from app.blueprints.health import health_bp
from app.extensions import db, limiter


@health_bp.get("/health")
@limiter.exempt
def health_check():
    """Return service and database connectivity status."""
    db.session.execute(text("SELECT 1"))
    return jsonify({"status": "ok", "database": "connected"}), 200
