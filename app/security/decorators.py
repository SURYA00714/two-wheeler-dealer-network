"""Authentication and RBAC authorization decorators."""

from functools import wraps
from flask import request
from flask_jwt_extended import get_jwt_identity, verify_jwt_in_request
from app.errors import ForbiddenError, UnauthorizedError
from app.extensions import db
from app.models.dealer import Dealer


def get_current_dealer() -> Dealer:
    """Resolve and cache the authenticated Dealer on the current HTTP request."""
    cached = getattr(request, "_current_dealer", None)
    if cached is not None:
        return cached

    identity = get_jwt_identity()
    if not identity:
        raise UnauthorizedError("Authentication required.")

    dealer = db.session.get(Dealer, int(identity))
    if dealer is None:
        raise UnauthorizedError("Authenticated dealer account not found.")
    if dealer.account_status != "ACTIVE":
        raise ForbiddenError("Account is suspended.")

    request._current_dealer = dealer
    return dealer


def roles_required(*allowed_roles: str):
    """Require an active authenticated dealer with one of the allowed roles."""

    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            verify_jwt_in_request()
            dealer = get_current_dealer()
            if dealer.role not in allowed_roles:
                raise ForbiddenError("Insufficient permissions for this action.")
            return fn(*args, **kwargs)

        return wrapper

    return decorator


def verified_dealer_required(fn):
    """Require an active VERIFIED_DEALER account."""

    @wraps(fn)
    def wrapper(*args, **kwargs):
        verify_jwt_in_request()
        dealer = get_current_dealer()
        if dealer.role != "VERIFIED_DEALER" or dealer.verification_status != "VERIFIED":
            raise ForbiddenError("Only verified dealers can perform this action.")
        return fn(*args, **kwargs)

    return wrapper
