from flask import Blueprint

inquiries_bp = Blueprint("inquiries", __name__, url_prefix="/api/v1/inquiries")

from app.blueprints.inquiries import routes  # noqa: E402, F401
