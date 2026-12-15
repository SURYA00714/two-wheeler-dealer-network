"""Authentication routes: register, login, refresh, logout, me."""

from flask import jsonify, request
from flask_jwt_extended import jwt_required, set_refresh_cookies, unset_jwt_cookies
from app.blueprints.auth import auth_bp
from app.extensions import limiter
from app.schemas.auth_schema import LoginSchema, RefreshSchema, RegisterSchema
from app.schemas.dealer_schema import DealerPrivateSchema
from app.security import get_current_dealer
from app.services.auth_service import (
    login_dealer,
    refresh_session,
    register_dealer,
    revoke_refresh_token,
)

_register_schema = RegisterSchema()
_login_schema = LoginSchema()
_refresh_schema = RefreshSchema()
_dealer_private_schema = DealerPrivateSchema()


@auth_bp.post("/register")
@limiter.limit("10 per hour")
def register():
    """Register a new dealership (starts as PENDING_DEALER)."""
    payload = _register_schema.load(request.get_json() or {})
    dealer = register_dealer(payload)
    return jsonify({"dealer": _dealer_private_schema.dump(dealer)}), 201


@auth_bp.post("/login")
@limiter.limit("20 per minute")
def login():
    """Authenticate using Dealer ID and password."""
    payload = _login_schema.load(request.get_json() or {})
    dealer, access_token, refresh_token = login_dealer(payload["dealer_id"], payload["password"])
    resp = jsonify(
        {
            "access_token": access_token,
            "refresh_token": refresh_token,
            "dealer": _dealer_private_schema.dump(dealer),
        }
    )
    set_refresh_cookies(resp, refresh_token)
    return resp, 200


@auth_bp.post("/refresh")
@limiter.limit("30 per minute")
def refresh():
    """Rotate refresh token from HttpOnly cookie or JSON body."""
    body = _refresh_schema.load(request.get_json(silent=True) or {})
    raw_refresh = body.get("refresh_token") or request.cookies.get("refresh_token_cookie")
    dealer, access_token, new_refresh = refresh_session(raw_refresh or "")
    resp = jsonify(
        {
            "access_token": access_token,
            "refresh_token": new_refresh,
            "dealer": _dealer_private_schema.dump(dealer),
        }
    )
    set_refresh_cookies(resp, new_refresh)
    return resp, 200


@auth_bp.post("/logout")
def logout():
    """Revoke refresh token and clear cookies."""
    body = request.get_json(silent=True) or {}
    raw_refresh = body.get("refresh_token") or request.cookies.get("refresh_token_cookie")
    revoke_refresh_token(raw_refresh)
    resp = jsonify({"message": "Logged out successfully."})
    unset_jwt_cookies(resp)
    return resp, 200


@auth_bp.get("/me")
@jwt_required()
def me():
    """Return the authenticated dealer's profile."""
    dealer = get_current_dealer()
    return jsonify({"dealer": _dealer_private_schema.dump(dealer)}), 200
