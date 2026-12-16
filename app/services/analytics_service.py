"""Analytics service computing real-time metrics from database records."""

from collections import defaultdict
from sqlalchemy import func, select
from app.extensions import db
from app.models.bike import Bike
from app.models.bike_model import BikeModel
from app.models.dealer import Dealer
from app.models.transfer import TransferRequest


def get_dashboard_analytics(dealer: Dealer) -> dict:
    """Compute network-wide and dealer-specific dashboard KPIs."""
    net_total = db.session.scalar(
        select(func.count(Bike.id)).where(
            Bike.availability_status.in_(("AVAILABLE", "RESERVED", "IN_TRANSIT"))
        )
    ) or 0
    net_available = db.session.scalar(
        select(func.count(Bike.id)).where(Bike.availability_status == "AVAILABLE")
    ) or 0
    net_reserved = db.session.scalar(
        select(func.count(Bike.id)).where(Bike.availability_status == "RESERVED")
    ) or 0
    net_in_transit = db.session.scalar(
        select(func.count(Bike.id)).where(Bike.availability_status == "IN_TRANSIT")
    ) or 0

    pending_transfers = db.session.scalar(
        select(func.count(TransferRequest.id)).where(TransferRequest.status == "REQUESTED")
    ) or 0
    completed_transfers = db.session.scalar(
        select(func.count(TransferRequest.id)).where(TransferRequest.status == "COMPLETED")
    ) or 0

    dealer_total = db.session.scalar(
        select(func.count(Bike.id)).where(
            Bike.dealer_id == dealer.id,
            Bike.availability_status != "SOLD_OR_REMOVED",
        )
    ) or 0
    dealer_available = db.session.scalar(
        select(func.count(Bike.id)).where(
            Bike.dealer_id == dealer.id,
            Bike.availability_status == "AVAILABLE",
        )
    ) or 0
    dealer_reserved = db.session.scalar(
        select(func.count(Bike.id)).where(
            Bike.dealer_id == dealer.id,
            Bike.availability_status == "RESERVED",
        )
    ) or 0
    dealer_in_transit = db.session.scalar(
        select(func.count(Bike.id)).where(
            Bike.dealer_id == dealer.id,
            Bike.availability_status == "IN_TRANSIT",
        )
    ) or 0

    incoming_pending = db.session.scalar(
        select(func.count(TransferRequest.id)).where(
            TransferRequest.source_dealer_id == dealer.id,
            TransferRequest.status == "REQUESTED",
        )
    ) or 0
    outgoing_pending = db.session.scalar(
        select(func.count(TransferRequest.id)).where(
            TransferRequest.destination_dealer_id == dealer.id,
            TransferRequest.status == "REQUESTED",
        )
    ) or 0

    return {
        "network": {
            "total_inventory": net_total,
            "available_vehicles": net_available,
            "reserved_vehicles": net_reserved,
            "in_transit_vehicles": net_in_transit,
            "pending_transfer_requests": pending_transfers,
            "completed_transfers": completed_transfers,
        },
        "dealer": {
            "total_inventory": dealer_total,
            "available_vehicles": dealer_available,
            "reserved_vehicles": dealer_reserved,
            "in_transit_vehicles": dealer_in_transit,
            "incoming_pending_transfers": incoming_pending,
            "outgoing_pending_transfers": outgoing_pending,
        },
    }


def get_inventory_analytics() -> dict:
    """Compute dealer-wise, manufacturer-wise, and status inventory distributions."""
    dealer_rows = db.session.execute(
        select(Dealer.dealer_id, Dealer.dealership_name, func.count(Bike.id))
        .join(Bike, Bike.dealer_id == Dealer.id)
        .where(Bike.availability_status != "SOLD_OR_REMOVED")
        .group_by(Dealer.id, Dealer.dealer_id, Dealer.dealership_name)
        .order_by(func.count(Bike.id).desc())
    ).all()

    mfg_rows = db.session.execute(
        select(BikeModel.manufacturer, func.count(Bike.id))
        .join(Bike, Bike.model_id == BikeModel.id)
        .where(Bike.availability_status != "SOLD_OR_REMOVED")
        .group_by(BikeModel.manufacturer)
        .order_by(func.count(Bike.id).desc())
    ).all()

    status_rows = db.session.execute(
        select(Bike.availability_status, func.count(Bike.id)).group_by(Bike.availability_status)
    ).all()

    return {
        "dealer_distribution": [
            {"dealer_id": r[0], "dealership_name": r[1], "count": r[2]} for r in dealer_rows
        ],
        "manufacturer_distribution": [{"manufacturer": r[0], "count": r[1]} for r in mfg_rows],
        "status_breakdown": [{"status": r[0], "count": r[1]} for r in status_rows],
    }


def get_transfer_analytics() -> dict:
    """Compute transfer status breakdown and monthly transfer statistics."""
    status_rows = db.session.execute(
        select(TransferRequest.status, func.count(TransferRequest.id)).group_by(TransferRequest.status)
    ).all()

    transfers = db.session.scalars(select(TransferRequest).order_by(TransferRequest.created_at.asc())).all()
    monthly_counts: dict[str, int] = defaultdict(int)
    monthly_completed_value: dict[str, float] = defaultdict(float)

    for tr in transfers:
        month_key = tr.created_at.strftime("%Y-%m")
        monthly_counts[month_key] += 1
        if tr.status == "COMPLETED":
            monthly_completed_value[month_key] += float(tr.proposed_price)

    monthly_stats = [
        {
            "month": m,
            "total_requests": monthly_counts[m],
            "completed_value": round(monthly_completed_value[m], 2),
        }
        for m in sorted(monthly_counts.keys())
    ]

    return {
        "status_breakdown": [{"status": r[0], "count": r[1]} for r in status_rows],
        "monthly_statistics": monthly_stats,
    }
