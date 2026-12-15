"""Dealer profile, discovery, and admin verification services."""

from sqlalchemy import or_, select
from app.errors import ForbiddenError, NotFoundError
from app.extensions import db
from app.models.audit_log import AuditLog
from app.models.dealer import Dealer
from app.services.audit_service import record_audit
from app.utils.pagination import paginate_select


def update_dealer_profile(dealer: Dealer, data: dict) -> Dealer:
    """Update mutable dealership profile fields."""
    for field in ("dealership_name", "owner_name", "phone", "address", "city", "state", "postal_code", "latitude", "longitude"):
        if field in data:
            val = data[field]
            setattr(dealer, field, val.strip() if isinstance(val, str) else val)

    record_audit("DEALER_PROFILE_UPDATED", "Dealer", dealer.id, actor_id=dealer.id)
    db.session.commit()
    return dealer


def list_verified_dealers(filters: dict, page: int, per_page: int):
    """List active, verified partner dealerships with optional search/city/state filters."""
    stmt = select(Dealer).where(
        Dealer.verification_status == "VERIFIED",
        Dealer.account_status == "ACTIVE",
        Dealer.role == "VERIFIED_DEALER",
    )

    if q := filters.get("q"):
        like_q = f"%{q.strip()}%"
        stmt = stmt.where(or_(Dealer.dealership_name.ilike(like_q), Dealer.city.ilike(like_q), Dealer.dealer_id.ilike(like_q)))
    if city := filters.get("city"):
        stmt = stmt.where(Dealer.city.ilike(f"%{city.strip()}%"))
    if state := filters.get("state"):
        stmt = stmt.where(Dealer.state.ilike(f"%{state.strip()}%"))

    stmt = stmt.order_by(Dealer.dealership_name.asc())
    return paginate_select(stmt, page, per_page)


def get_verified_dealer_by_id(dealer_pk: int) -> Dealer:
    """Fetch a single verified, active dealer for partner directory."""
    dealer = db.session.get(Dealer, dealer_pk)
    if dealer is None or dealer.role == "SUPER_ADMIN":
        raise NotFoundError("Dealer not found.")
    if dealer.verification_status != "VERIFIED" or dealer.account_status != "ACTIVE":
        raise NotFoundError("Dealer is not available in the verified directory.")
    return dealer


def list_pending_dealers(page: int, per_page: int):
    """Admin: list dealerships awaiting verification."""
    stmt = (
        select(Dealer)
        .where(Dealer.verification_status == "PENDING", Dealer.role != "SUPER_ADMIN")
        .order_by(Dealer.created_at.asc())
    )
    return paginate_select(stmt, page, per_page)


def list_all_dealers(verification_status: str | None, q: str | None, page: int, per_page: int):
    """Admin: list all non-admin dealerships with optional status and search filters."""
    stmt = select(Dealer).where(Dealer.role != "SUPER_ADMIN")
    if verification_status:
        stmt = stmt.where(Dealer.verification_status == verification_status.strip().upper())
    if q:
        like_q = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(Dealer.dealership_name.ilike(like_q), Dealer.dealer_id.ilike(like_q), Dealer.city.ilike(like_q))
        )
    stmt = stmt.order_by(Dealer.created_at.desc())
    return paginate_select(stmt, page, per_page)


def list_audit_logs(page: int, per_page: int):
    """Admin: list recent security and business audit logs."""
    stmt = select(AuditLog).order_by(AuditLog.timestamp.desc())
    return paginate_select(stmt, page, per_page)


def verify_dealer(admin: Dealer, target_dealer_id: int, decision: str, notes: str | None = None) -> Dealer:
    """Admin: approve (VERIFIED) or reject (REJECTED) a pending dealership."""
    dealer = db.session.get(Dealer, target_dealer_id)
    if dealer is None or dealer.role == "SUPER_ADMIN":
        raise NotFoundError("Dealer not found.")

    dealer.verification_status = decision
    if decision == "VERIFIED":
        dealer.role = "VERIFIED_DEALER"
    else:
        dealer.role = "PENDING_DEALER"

    record_audit(
        f"DEALER_{decision}",
        "Dealer",
        dealer.id,
        actor_id=admin.id,
        metadata={"notes": notes},
    )
    db.session.commit()
    return dealer


def set_dealer_account_status(admin: Dealer, target_dealer_id: int, account_status: str, reason: str | None = None) -> Dealer:
    """Admin: suspend or reactivate a dealership account."""
    if admin.id == target_dealer_id:
        raise ForbiddenError("Admins cannot suspend their own account.")
    dealer = db.session.get(Dealer, target_dealer_id)
    if dealer is None or dealer.role == "SUPER_ADMIN":
        raise NotFoundError("Dealer not found.")

    dealer.account_status = account_status
    record_audit(
        f"DEALER_ACCOUNT_{account_status}",
        "Dealer",
        dealer.id,
        actor_id=admin.id,
        metadata={"reason": reason},
    )
    db.session.commit()
    return dealer
