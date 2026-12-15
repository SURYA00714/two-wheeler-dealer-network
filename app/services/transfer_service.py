"""Inter-dealer transfer service with transactional locking and full audit history."""

from datetime import datetime, timezone
from decimal import Decimal
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from app.errors import ConflictError, ForbiddenError, NotFoundError, ValidationFailedError
from app.extensions import db
from app.models.bike import Bike
from app.models.dealer import Dealer
from app.models.inventory_history import InventoryHistory
from app.models.transfer import TransferRequest
from app.models.transfer_history import TransferHistory
from app.services.audit_service import record_audit
from app.utils.pagination import paginate_select

ACTIVE_TRANSFER_STATUSES = ("REQUESTED", "APPROVED", "IN_TRANSIT")


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _log_transfer_transition(
    transfer: TransferRequest,
    prev_status: str | None,
    new_status: str,
    actor_id: int,
    notes: str | None = None,
) -> None:
    db.session.add(
        TransferHistory(
            transfer_id=transfer.id,
            previous_status=prev_status,
            new_status=new_status,
            changed_by=actor_id,
            notes=notes,
        )
    )


def _log_inventory_status(bike: Bike, dealer_id: int, prev_status: str | None, new_status: str) -> None:
    db.session.add(
        InventoryHistory(
            bike_id=bike.id,
            dealer_id=dealer_id,
            previous_status=prev_status,
            new_status=new_status,
        )
    )


def request_transfer(dealer: Dealer, bike_id: int, proposed_price: Decimal, request_notes: str | None = None) -> TransferRequest:
    """Create a transfer request for another verified dealer's AVAILABLE vehicle."""
    bike = db.session.scalar(select(Bike).where(Bike.id == bike_id).with_for_update())
    if bike is None:
        raise NotFoundError("Vehicle not found.")
    if bike.dealer_id == dealer.id:
        raise ValidationFailedError("You cannot request a transfer of your own vehicle.")
    if bike.availability_status != "AVAILABLE":
        raise ConflictError(f"Vehicle is not available for transfer (current status: {bike.availability_status}).")

    source_dealer = db.session.get(Dealer, bike.dealer_id)
    if source_dealer is None or source_dealer.verification_status != "VERIFIED" or source_dealer.account_status != "ACTIVE":
        raise ForbiddenError("Source dealer is not active or verified.")

    existing_active = db.session.scalar(
        select(TransferRequest).where(
            TransferRequest.bike_id == bike.id,
            TransferRequest.status.in_(ACTIVE_TRANSFER_STATUSES),
        )
    )
    if existing_active is not None:
        raise ConflictError("An active transfer request already exists for this vehicle.")

    transfer = TransferRequest(
        source_dealer_id=bike.dealer_id,
        destination_dealer_id=dealer.id,
        bike_id=bike.id,
        proposed_price=Decimal(str(proposed_price)),
        status="REQUESTED",
        request_notes=request_notes.strip() if request_notes else None,
    )
    db.session.add(transfer)
    try:
        db.session.flush()
    except IntegrityError as exc:
        db.session.rollback()
        raise ConflictError("An active transfer request already exists for this vehicle.") from exc

    _log_transfer_transition(transfer, None, "REQUESTED", dealer.id, notes=request_notes)
    record_audit("TRANSFER_REQUESTED", "TransferRequest", transfer.id, actor_id=dealer.id, metadata={"bike_id": bike.id})
    db.session.commit()
    return transfer


def list_transfers(dealer: Dealer, direction: str | None, status: str | None, page: int, per_page: int):
    """List incoming, outgoing, or all transfers for the dealer (or all for SUPER_ADMIN)."""
    stmt = select(TransferRequest)
    if dealer.role != "SUPER_ADMIN":
        dir_norm = (direction or "all").lower()
        if dir_norm == "incoming":
            stmt = stmt.where(TransferRequest.source_dealer_id == dealer.id)
        elif dir_norm == "outgoing":
            stmt = stmt.where(TransferRequest.destination_dealer_id == dealer.id)
        else:
            stmt = stmt.where(
                or_(
                    TransferRequest.source_dealer_id == dealer.id,
                    TransferRequest.destination_dealer_id == dealer.id,
                )
            )
    if status:
        stmt = stmt.where(TransferRequest.status == status.strip().upper())

    stmt = stmt.order_by(TransferRequest.created_at.desc())
    return paginate_select(stmt, page, per_page)


def get_transfer_for_viewer(viewer: Dealer, transfer_id: int) -> TransferRequest:
    """Get a single transfer request if viewer is involved or SUPER_ADMIN."""
    transfer = db.session.get(TransferRequest, transfer_id)
    if transfer is None:
        raise NotFoundError("Transfer request not found.")
    if viewer.role != "SUPER_ADMIN" and viewer.id not in (transfer.source_dealer_id, transfer.destination_dealer_id):
        raise ForbiddenError("You do not have access to this transfer request.")
    return transfer


def approve_transfer(dealer: Dealer, transfer_id: int, notes: str | None = None) -> TransferRequest:
    """Source dealer approves a REQUESTED transfer and reserves the vehicle atomically."""
    transfer = db.session.scalar(select(TransferRequest).where(TransferRequest.id == transfer_id).with_for_update())
    if transfer is None:
        raise NotFoundError("Transfer request not found.")
    if transfer.source_dealer_id != dealer.id:
        raise ForbiddenError("Only the current vehicle-owning dealer can approve this transfer.")
    if transfer.status != "REQUESTED":
        raise ConflictError(f"Cannot approve transfer from status {transfer.status}.")

    bike = db.session.scalar(select(Bike).where(Bike.id == transfer.bike_id).with_for_update())
    if bike is None or bike.dealer_id != dealer.id or bike.availability_status != "AVAILABLE":
        raise ConflictError("Vehicle is no longer available for reservation.")

    prev_bike_status = bike.availability_status
    bike.availability_status = "RESERVED"
    transfer.status = "APPROVED"
    transfer.approval_notes = notes.strip() if notes else None
    transfer.approved_at = _utcnow()

    _log_inventory_status(bike, dealer.id, prev_bike_status, "RESERVED")
    _log_transfer_transition(transfer, "REQUESTED", "APPROVED", dealer.id, notes=notes)
    record_audit("TRANSFER_APPROVED", "TransferRequest", transfer.id, actor_id=dealer.id, metadata={"bike_id": bike.id})
    db.session.commit()
    return transfer


def reject_transfer(dealer: Dealer, transfer_id: int, notes: str | None = None) -> TransferRequest:
    """Source dealer rejects a REQUESTED transfer."""
    transfer = db.session.scalar(select(TransferRequest).where(TransferRequest.id == transfer_id).with_for_update())
    if transfer is None:
        raise NotFoundError("Transfer request not found.")
    if transfer.source_dealer_id != dealer.id:
        raise ForbiddenError("Only the source dealer can reject this transfer.")
    if transfer.status != "REQUESTED":
        raise ConflictError(f"Cannot reject transfer from status {transfer.status}.")

    transfer.status = "REJECTED"
    transfer.approval_notes = notes.strip() if notes else None
    _log_transfer_transition(transfer, "REQUESTED", "REJECTED", dealer.id, notes=notes)
    record_audit("TRANSFER_REJECTED", "TransferRequest", transfer.id, actor_id=dealer.id)
    db.session.commit()
    return transfer


def dispatch_transfer(dealer: Dealer, transfer_id: int, notes: str | None = None) -> TransferRequest:
    """Source dealer dispatches an APPROVED transfer (bike -> IN_TRANSIT)."""
    transfer = db.session.scalar(select(TransferRequest).where(TransferRequest.id == transfer_id).with_for_update())
    if transfer is None:
        raise NotFoundError("Transfer request not found.")
    if transfer.source_dealer_id != dealer.id:
        raise ForbiddenError("Only the source dealer can dispatch this transfer.")
    if transfer.status != "APPROVED":
        raise ConflictError(f"Cannot dispatch transfer from status {transfer.status}.")

    bike = db.session.scalar(select(Bike).where(Bike.id == transfer.bike_id).with_for_update())
    if bike is None or bike.availability_status != "RESERVED":
        raise ConflictError("Vehicle must be RESERVED before dispatch.")

    bike.availability_status = "IN_TRANSIT"
    transfer.status = "IN_TRANSIT"
    transfer.dispatched_at = _utcnow()

    _log_inventory_status(bike, dealer.id, "RESERVED", "IN_TRANSIT")
    _log_transfer_transition(transfer, "APPROVED", "IN_TRANSIT", dealer.id, notes=notes)
    record_audit("TRANSFER_DISPATCHED", "TransferRequest", transfer.id, actor_id=dealer.id, metadata={"bike_id": bike.id})
    db.session.commit()
    return transfer


def receive_transfer(dealer: Dealer, transfer_id: int, notes: str | None = None) -> TransferRequest:
    """Destination dealer confirms receipt; ownership transfers atomically."""
    transfer = db.session.scalar(select(TransferRequest).where(TransferRequest.id == transfer_id).with_for_update())
    if transfer is None:
        raise NotFoundError("Transfer request not found.")
    if transfer.destination_dealer_id != dealer.id:
        raise ForbiddenError("Only the destination dealer can confirm receipt.")
    if transfer.status != "IN_TRANSIT":
        raise ConflictError(f"Cannot confirm receipt from status {transfer.status}.")

    bike = db.session.scalar(select(Bike).where(Bike.id == transfer.bike_id).with_for_update())
    if bike is None or bike.availability_status != "IN_TRANSIT":
        raise ConflictError("Vehicle must be IN_TRANSIT to confirm receipt.")

    previous_owner_id = bike.dealer_id
    bike.dealer_id = transfer.destination_dealer_id
    bike.availability_status = "AVAILABLE"
    transfer.status = "COMPLETED"
    transfer.received_at = _utcnow()

    _log_inventory_status(bike, transfer.destination_dealer_id, "IN_TRANSIT", "AVAILABLE")
    _log_transfer_transition(transfer, "IN_TRANSIT", "COMPLETED", dealer.id, notes=notes)
    record_audit(
        "TRANSFER_COMPLETED",
        "TransferRequest",
        transfer.id,
        actor_id=dealer.id,
        metadata={"bike_id": bike.id, "from_dealer": previous_owner_id, "to_dealer": transfer.destination_dealer_id},
    )
    db.session.commit()
    return transfer


def cancel_transfer(dealer: Dealer, transfer_id: int, notes: str | None = None) -> TransferRequest:
    """Cancel a REQUESTED or APPROVED transfer and release any reservation."""
    transfer = db.session.scalar(select(TransferRequest).where(TransferRequest.id == transfer_id).with_for_update())
    if transfer is None:
        raise NotFoundError("Transfer request not found.")

    prev_status = transfer.status
    if prev_status == "REQUESTED":
        if dealer.id != transfer.destination_dealer_id:
            raise ForbiddenError("Only the requesting dealer can cancel a REQUESTED transfer.")
    elif prev_status == "APPROVED":
        if dealer.id not in (transfer.source_dealer_id, transfer.destination_dealer_id):
            raise ForbiddenError("Only involved dealers can cancel an APPROVED transfer.")
        bike = db.session.scalar(select(Bike).where(Bike.id == transfer.bike_id).with_for_update())
        if bike is not None and bike.availability_status == "RESERVED":
            bike.availability_status = "AVAILABLE"
            _log_inventory_status(bike, bike.dealer_id, "RESERVED", "AVAILABLE")
    else:
        raise ConflictError(f"Cannot cancel transfer in status {prev_status}.")

    transfer.status = "CANCELLED"
    _log_transfer_transition(transfer, prev_status, "CANCELLED", dealer.id, notes=notes)
    record_audit("TRANSFER_CANCELLED", "TransferRequest", transfer.id, actor_id=dealer.id)
    db.session.commit()
    return transfer


def dispute_transfer(dealer: Dealer, transfer_id: int, notes: str | None = None) -> TransferRequest:
    """Flag an IN_TRANSIT transfer as DISPUTED so it cannot silently complete."""
    transfer = db.session.scalar(select(TransferRequest).where(TransferRequest.id == transfer_id).with_for_update())
    if transfer is None:
        raise NotFoundError("Transfer request not found.")
    if dealer.id not in (transfer.source_dealer_id, transfer.destination_dealer_id):
        raise ForbiddenError("Only involved dealers can dispute this transfer.")
    if transfer.status != "IN_TRANSIT":
        raise ConflictError("Only IN_TRANSIT transfers can be disputed.")

    transfer.status = "DISPUTED"
    _log_transfer_transition(transfer, "IN_TRANSIT", "DISPUTED", dealer.id, notes=notes)
    record_audit("TRANSFER_DISPUTED", "TransferRequest", transfer.id, actor_id=dealer.id, metadata={"notes": notes})
    db.session.commit()
    return transfer


def admin_resolve_dispute(admin: Dealer, transfer_id: int, resolution: str, notes: str | None = None) -> TransferRequest:
    """Super Admin: resolve a DISPUTED transfer by completing or reverting it."""
    if admin.role != "SUPER_ADMIN":
        raise ForbiddenError("Only Super Admin can resolve disputed transfers.")

    transfer = db.session.scalar(select(TransferRequest).where(TransferRequest.id == transfer_id).with_for_update())
    if transfer is None:
        raise NotFoundError("Transfer request not found.")
    if transfer.status != "DISPUTED":
        raise ConflictError("Only DISPUTED transfers can be resolved.")

    bike = db.session.scalar(select(Bike).where(Bike.id == transfer.bike_id).with_for_update())
    if bike is None:
        raise NotFoundError("Associated vehicle not found.")

    res = resolution.strip().upper()
    if res == "COMPLETE":
        prev_owner = bike.dealer_id
        bike.dealer_id = transfer.destination_dealer_id
        bike.availability_status = "AVAILABLE"
        transfer.status = "COMPLETED"
        transfer.received_at = _utcnow()
        _log_inventory_status(bike, transfer.destination_dealer_id, "IN_TRANSIT", "AVAILABLE")
        _log_transfer_transition(transfer, "DISPUTED", "COMPLETED", admin.id, notes=notes)
        record_audit(
            "TRANSFER_DISPUTE_RESOLVED_COMPLETE",
            "TransferRequest",
            transfer.id,
            actor_id=admin.id,
            metadata={"from_dealer": prev_owner, "to_dealer": transfer.destination_dealer_id},
        )
    elif res == "REVERT":
        bike.availability_status = "AVAILABLE"
        transfer.status = "CANCELLED"
        _log_inventory_status(bike, bike.dealer_id, "IN_TRANSIT", "AVAILABLE")
        _log_transfer_transition(transfer, "DISPUTED", "CANCELLED", admin.id, notes=notes)
        record_audit("TRANSFER_DISPUTE_RESOLVED_REVERT", "TransferRequest", transfer.id, actor_id=admin.id)
    else:
        raise ValidationFailedError("Resolution must be COMPLETE or REVERT.")

    db.session.commit()
    return transfer
