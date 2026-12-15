from flask import Blueprint

dealers_bp = Blueprint("dealers", __name__, url_prefix="/api/v1/dealers")

from app.blueprints.dealers import routes  # noqa: E402, F401
