"""Inquiry service: inter-dealer vehicle inquiries and responses."""

from sqlalchemy import or_, select
from app.errors import ConflictError, ForbiddenError, NotFoundError, ValidationFailedError
from app.extensions import db
from app.models.bike import Bike
from app.models.dealer import Dealer
from app.models.inquiry import Inquiry
from app.services.audit_service import record_audit
from app.utils.pagination import paginate_select


def create_inquiry(dealer: Dealer, bike_id: int, message: str) -> Inquiry:
    """Create an inquiry from a verified dealer to the vehicle's owning dealer."""
    bike = db.session.get(Bike, bike_id)
    if bike is None:
        raise NotFoundError("Vehicle not found.")
    if bike.dealer_id == dealer.id:
        raise ValidationFailedError("You cannot send an inquiry for your own vehicle.")
    if bike.availability_status != "AVAILABLE":
        raise ConflictError("Inquiries can only be sent for AVAILABLE vehicles.")

    supplying_dealer = db.session.get(Dealer, bike.dealer_id)
    if supplying_dealer is None or supplying_dealer.verification_status != "VERIFIED" or supplying_dealer.account_status != "ACTIVE":
        raise ForbiddenError("Target dealer is not active or verified.")

    inquiry = Inquiry(
        requesting_dealer_id=dealer.id,
        supplying_dealer_id=bike.dealer_id,
        bike_id=bike.id,
        message=message.strip(),
        status="OPEN",
    )
    db.session.add(inquiry)
    db.session.flush()
    record_audit("INQUIRY_CREATED", "Inquiry", inquiry.id, actor_id=dealer.id, metadata={"bike_id": bike.id})
    db.session.commit()
    return inquiry


def list_inquiries(dealer: Dealer, direction: str | None, status: str | None, page: int, per_page: int):
    """List sent, received, or all inquiries for the authenticated dealer."""
    stmt = select(Inquiry)
    dir_norm = (direction or "all").lower()
    if dir_norm == "sent":
        stmt = stmt.where(Inquiry.requesting_dealer_id == dealer.id)
    elif dir_norm == "received":
        stmt = stmt.where(Inquiry.supplying_dealer_id == dealer.id)
    else:
        stmt = stmt.where(
            or_(Inquiry.requesting_dealer_id == dealer.id, Inquiry.supplying_dealer_id == dealer.id)
        )

    if status:
        stmt = stmt.where(Inquiry.status == status.strip().upper())

    stmt = stmt.order_by(Inquiry.created_at.desc())
    return paginate_select(stmt, page, per_page)


def get_inquiry_for_dealer(dealer: Dealer, inquiry_id: int) -> Inquiry:
    """Fetch a single inquiry if the dealer is a participant."""
    inquiry = db.session.get(Inquiry, inquiry_id)
    if inquiry is None:
        raise NotFoundError("Inquiry not found.")
    if dealer.id not in (inquiry.requesting_dealer_id, inquiry.supplying_dealer_id) and dealer.role != "SUPER_ADMIN":
        raise ForbiddenError("You do not have access to this inquiry.")
    return inquiry


def respond_to_inquiry(dealer: Dealer, inquiry_id: int, action: str, reply_message: str | None = None) -> Inquiry:
    """Reply, accept, reject, or close an inquiry."""
    inquiry = get_inquiry_for_dealer(dealer, inquiry_id)
    if inquiry.status == "CLOSED":
        raise ConflictError("Inquiry is already closed.")

    act = action.upper()
    if act in ("REPLY", "ACCEPT", "REJECT"):
        if dealer.id != inquiry.supplying_dealer_id:
            raise ForbiddenError("Only the supplying dealer can reply, accept, or reject an inquiry.")
        if act == "REPLY" and not reply_message:
            raise ValidationFailedError("reply_message is required when action is REPLY.")
        if reply_message:
            inquiry.reply_message = reply_message.strip()
        inquiry.status = {"REPLY": "REPLIED", "ACCEPT": "ACCEPTED", "REJECT": "REJECTED"}[act]
    elif act == "CLOSE":
        if dealer.id not in (inquiry.requesting_dealer_id, inquiry.supplying_dealer_id):
            raise ForbiddenError("Only inquiry participants can close it.")
        if reply_message:
            inquiry.reply_message = reply_message.strip()
        inquiry.status = "CLOSED"

    record_audit("INQUIRY_RESPONDED", "Inquiry", inquiry.id, actor_id=dealer.id, metadata={"action": act})
    db.session.commit()
    return inquiry
