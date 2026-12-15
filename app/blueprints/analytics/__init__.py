from flask import Blueprint

analytics_bp = Blueprint("analytics", __name__, url_prefix="/api/v1")

from app.blueprints.analytics import routes  # noqa: E402, F401
