"""Pagination helper for SQLAlchemy 2.x queries."""

from flask import request
from app.extensions import db


def get_pagination_params(default_per_page: int = 20, max_per_page: int = 100) -> tuple[int, int]:
    """Extract and clamp page and per_page query parameters."""
    try:
        page = max(1, int(request.args.get("page", 1)))
    except (TypeError, ValueError):
        page = 1
    try:
        per_page = int(request.args.get("per_page", default_per_page))
    except (TypeError, ValueError):
        per_page = default_per_page
    per_page = max(1, min(per_page, max_per_page))
    return page, per_page


def paginate_select(stmt, page: int, per_page: int):
    """Execute a SQLAlchemy 2.x select() statement with pagination."""
    return db.paginate(stmt, page=page, per_page=per_page, error_out=False)


def pagination_meta(pagination) -> dict:
    """Build standard pagination metadata dictionary."""
    return {
        "page": pagination.page,
        "per_page": pagination.per_page,
        "total": pagination.total,
        "pages": pagination.pages,
        "has_next": pagination.has_next,
        "has_prev": pagination.has_prev,
    }
