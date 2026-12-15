"""Dealer profile and verified partner directory routes."""

from flask import jsonify, request
from flask_jwt_extended import jwt_required
from app.blueprints.dealers import dealers_bp
from app.schemas.dealer_schema import DealerPrivateSchema, DealerPublicSchema, DealerUpdateSchema
from app.security import get_current_dealer, verified_dealer_required
from app.services.dealer_service import (
    get_verified_dealer_by_id,
    list_verified_dealers,
    update_dealer_profile,
)
from app.utils import get_pagination_params, pagination_meta

_private_schema = DealerPrivateSchema()
_public_schema = DealerPublicSchema()
_public_list_schema = DealerPublicSchema(many=True)
_update_schema = DealerUpdateSchema()


@dealers_bp.get("/me")
@jwt_required()
def get_my_profile():
    """Return authenticated dealer's own profile."""
    dealer = get_current_dealer()
    return jsonify({"dealer": _private_schema.dump(dealer)}), 200


@dealers_bp.put("/me")
@jwt_required()
def update_my_profile():
    """Update authenticated dealer's profile."""
    dealer = get_current_dealer()
    payload = _update_schema.load(request.get_json() or {})
    updated = update_dealer_profile(dealer, payload)
    return jsonify({"dealer": _private_schema.dump(updated)}), 200


@dealers_bp.get("")
@verified_dealer_required
def list_dealers():
    """List verified partner dealerships with search and location filters."""
    page, per_page = get_pagination_params()
    filters = {
        "q": request.args.get("q"),
        "city": request.args.get("city"),
        "state": request.args.get("state"),
    }
    paginated = list_verified_dealers(filters, page, per_page)
    return jsonify({"dealers": _public_list_schema.dump(paginated.items), "pagination": pagination_meta(paginated)}), 200


@dealers_bp.get("/<int:dealer_pk>")
@verified_dealer_required
def get_dealer(dealer_pk: int):
    """Get a verified partner dealership's public profile."""
    dealer = get_verified_dealer_by_id(dealer_pk)
    return jsonify({"dealer": _public_schema.dump(dealer)}), 200
