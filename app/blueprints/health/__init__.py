from flask import Blueprint

health_bp = Blueprint("health", __name__, url_prefix="/api/v1")

from app.blueprints.health import routes  # noqa: E402, F401
