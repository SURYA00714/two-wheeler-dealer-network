"""Analytics and algorithmic matching routes."""

from flask import jsonify, request
from app.blueprints.analytics import analytics_bp
from app.security import get_current_dealer, roles_required, verified_dealer_required
from app.services.analytics_service import (
    get_dashboard_analytics,
    get_inventory_analytics,
    get_transfer_analytics,
)
from app.services.matching_service import match_vehicles, recommend_price


@analytics_bp.get("/analytics/dashboard")
@roles_required("VERIFIED_DEALER", "SUPER_ADMIN", "PENDING_DEALER")
def dashboard():
    """Return network-wide and dealer-specific KPIs."""
    dealer = get_current_dealer()
    return jsonify(get_dashboard_analytics(dealer)), 200


@analytics_bp.get("/analytics/inventory")
@roles_required("VERIFIED_DEALER", "SUPER_ADMIN")
def inventory_stats():
    """Return dealer-wise, manufacturer-wise, and status distributions."""
    return jsonify(get_inventory_analytics()), 200


@analytics_bp.get("/analytics/transfers")
@roles_required("VERIFIED_DEALER", "SUPER_ADMIN")
def transfer_stats():
    """Return transfer status breakdown and monthly statistics."""
    return jsonify(get_transfer_analytics()), 200


@analytics_bp.post("/matching/bikes")
@verified_dealer_required
def stock_matching():
    """Match and rank available partner vehicles against requested criteria."""
    dealer = get_current_dealer()
    criteria = request.get_json(silent=True) or {}
    matches = match_vehicles(dealer, criteria)
    return jsonify({"matches": matches}), 200


@analytics_bp.get("/matching/pricing-suggestion/<int:bike_id>")
@verified_dealer_required
def pricing_suggestion(bike_id: int):
    """Return a non-mutating dynamic pricing recommendation for a bike."""
    return jsonify(recommend_price(bike_id)), 200
