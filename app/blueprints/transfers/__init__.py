from flask import Blueprint

transfers_bp = Blueprint("transfers", __name__, url_prefix="/api/v1/transfers")

from app.blueprints.transfers import routes  # noqa: E402, F401
