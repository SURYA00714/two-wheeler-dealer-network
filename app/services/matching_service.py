"""Deterministic stock matching and dynamic pricing recommendation services."""

from datetime import datetime, timezone
from decimal import Decimal
from sqlalchemy import select
from app.errors import NotFoundError
from app.extensions import db
from app.models.bike import Bike
from app.models.bike_model import BikeModel
from app.models.dealer import Dealer
from app.models.transfer import TransferRequest


def match_vehicles(viewer: Dealer, criteria: dict, limit: int = 20) -> list[dict]:
    """Score and rank AVAILABLE partner vehicles against requested criteria."""
    stmt = (
        select(Bike)
        .join(BikeModel, Bike.model_id == BikeModel.id)
        .join(Dealer, Bike.dealer_id == Dealer.id)
        .where(
            Bike.availability_status == "AVAILABLE",
            Bike.dealer_id != viewer.id,
            Dealer.verification_status == "VERIFIED",
            Dealer.account_status == "ACTIVE",
        )
    )
    candidates = db.session.scalars(stmt).all()

    req_mfg = (criteria.get("manufacturer") or "").strip().lower()
    req_model = (criteria.get("model_name") or "").strip().lower()
    req_variant = (criteria.get("variant") or "").strip().lower()
    req_colour = (criteria.get("colour") or "").strip().lower()
    req_city = (criteria.get("city") or "").strip().lower()
    req_cc = criteria.get("engine_capacity")
    budget = Decimal(str(criteria["budget"])) if criteria.get("budget") else None

    scored = []
    for bike in candidates:
        score = 0
        reasons = []
        if req_mfg and bike.model.manufacturer.lower() == req_mfg:
            score += 30
            reasons.append("Exact manufacturer match")
        if req_model and req_model in bike.model.model_name.lower():
            score += 25
            reasons.append("Model match")
        if req_variant and req_variant in bike.variant.lower():
            score += 15
            reasons.append("Variant match")
        if req_colour and req_colour == bike.colour.lower():
            score += 10
            reasons.append("Colour match")
        if req_cc is not None and abs(bike.model.engine_capacity - int(req_cc)) <= 25:
            score += 10
            reasons.append("Engine capacity match")
        if req_city and req_city == bike.dealer.city.lower():
            score += 10
            reasons.append("Same city")
        if budget is not None:
            if bike.listing_price <= budget:
                score += 10
                reasons.append("Within budget")
            else:
                score -= 10

        if score > 0 or not any([req_mfg, req_model, req_variant, req_colour, req_city, req_cc, budget]):
            scored.append(
                {
                    "bike_id": bike.id,
                    "manufacturer": bike.model.manufacturer,
                    "model_name": bike.model.model_name,
                    "variant": bike.variant,
                    "colour": bike.colour,
                    "engine_capacity": bike.model.engine_capacity,
                    "listing_price": str(bike.listing_price),
                    "dealer_id": bike.dealer.dealer_id,
                    "dealership_name": bike.dealer.dealership_name,
                    "city": bike.dealer.city,
                    "state": bike.dealer.state,
                    "match_score": max(0, score),
                    "reasons": reasons,
                }
            )

    scored.sort(key=lambda x: (-x["match_score"], Decimal(x["listing_price"])))
    return scored[:limit]


def recommend_price(bike_id: int) -> dict:
    """Compute a transparent, non-mutating price range recommendation for a vehicle."""
    bike = db.session.get(Bike, bike_id)
    if bike is None:
        raise NotFoundError("Vehicle not found.")

    completed_prices = db.session.scalars(
        select(TransferRequest.proposed_price)
        .join(Bike, TransferRequest.bike_id == Bike.id)
        .where(
            Bike.model_id == bike.model_id,
            TransferRequest.status == "COMPLETED",
        )
    ).all()

    available_peers = db.session.scalars(
        select(Bike.listing_price).where(
            Bike.model_id == bike.model_id,
            Bike.availability_status == "AVAILABLE",
            Bike.id != bike.id,
        )
    ).all()

    created = bike.created_at
    if created.tzinfo is None:
        created = created.replace(tzinfo=timezone.utc)
    age_days = max(0, (datetime.now(timezone.utc) - created).days)

    base = float(bike.listing_price)
    factors = []
    if completed_prices:
        avg_transfer = sum(float(p) for p in completed_prices) / len(completed_prices)
        anchor = (base + avg_transfer) / 2.0
        factors.append(f"Anchored to {len(completed_prices)} completed transfer(s) avg {avg_transfer:.2f}")
    else:
        anchor = base
        factors.append("No completed historical transfers for this model yet; anchored to listing price")

    if age_days > 30:
        anchor *= 0.96
        factors.append(f"Inventory age {age_days} days (-4% liquidity adjustment)")
    if len(available_peers) >= 3:
        anchor *= 0.98
        factors.append(f"{len(available_peers)} competing units available (-2% supply adjustment)")

    return {
        "bike_id": bike.id,
        "current_listing_price": f"{base:.2f}",
        "suggested_min_price": f"{anchor * 0.95:.2f}",
        "suggested_max_price": f"{anchor * 1.03:.2f}",
        "inventory_age_days": age_days,
        "explanation": factors,
    }
