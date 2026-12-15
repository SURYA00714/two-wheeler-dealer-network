from flask import Blueprint

inventory_bp = Blueprint("inventory", __name__, url_prefix="/api/v1")

from app.blueprints.inventory import routes  # noqa: E402, F401
