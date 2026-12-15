"""Transfer routes implementing the inter-dealer transfer lifecycle."""

from flask import jsonify, request
from app.blueprints.transfers import transfers_bp
from app.extensions import limiter
from app.schemas.transfer_schema import TransferCreateSchema, TransferNotesSchema, TransferRequestSchema
from app.security import get_current_dealer, roles_required, verified_dealer_required
from app.security.idempotency import idempotent
from app.services.transfer_service import (
    approve_transfer,
    cancel_transfer,
    dispatch_transfer,
    dispute_transfer,
    get_transfer_for_viewer,
    list_transfers,
    receive_transfer,
    reject_transfer,
    request_transfer,
)
from app.utils import get_pagination_params, pagination_meta

_create_schema = TransferCreateSchema()
_notes_schema = TransferNotesSchema()
_transfer_schema = TransferRequestSchema()
_transfer_list_schema = TransferRequestSchema(many=True)


@transfers_bp.post("")
@verified_dealer_required
@limiter.limit("30 per hour")
@idempotent("transfers.create")
def create_transfer():
    """Request an inter-dealer vehicle transfer."""
    dealer = get_current_dealer()
    payload = _create_schema.load(request.get_json() or {})
    transfer = request_transfer(dealer, payload["bike_id"], payload["proposed_price"], payload.get("request_notes"))
    return jsonify({"transfer": _transfer_schema.dump(transfer)}), 201


@transfers_bp.get("")
@roles_required("VERIFIED_DEALER", "SUPER_ADMIN")
def get_transfers():
    """List transfers involving the authenticated dealer (or all for SUPER_ADMIN)."""
    viewer = get_current_dealer()
    page, per_page = get_pagination_params()
    paginated = list_transfers(viewer, request.args.get("direction"), request.args.get("status"), page, per_page)
    return (
        jsonify({"transfers": _transfer_list_schema.dump(paginated.items), "pagination": pagination_meta(paginated)}),
        200,
    )


@transfers_bp.get("/<int:transfer_id>")
@roles_required("VERIFIED_DEALER", "SUPER_ADMIN")
def get_transfer(transfer_id: int):
    """Get transfer details and transition history."""
    viewer = get_current_dealer()
    transfer = get_transfer_for_viewer(viewer, transfer_id)
    return jsonify({"transfer": _transfer_schema.dump(transfer)}), 200


@transfers_bp.post("/<int:transfer_id>/approve")
@verified_dealer_required
@idempotent("transfers.approve")
def approve(transfer_id: int):
    dealer = get_current_dealer()
    payload = _notes_schema.load(request.get_json(silent=True) or {})
    transfer = approve_transfer(dealer, transfer_id, payload.get("notes"))
    return jsonify({"transfer": _transfer_schema.dump(transfer)}), 200


@transfers_bp.post("/<int:transfer_id>/reject")
@verified_dealer_required
@idempotent("transfers.reject")
def reject(transfer_id: int):
    dealer = get_current_dealer()
    payload = _notes_schema.load(request.get_json(silent=True) or {})
    transfer = reject_transfer(dealer, transfer_id, payload.get("notes"))
    return jsonify({"transfer": _transfer_schema.dump(transfer)}), 200


@transfers_bp.post("/<int:transfer_id>/dispatch")
@verified_dealer_required
@idempotent("transfers.dispatch")
def dispatch(transfer_id: int):
    dealer = get_current_dealer()
    payload = _notes_schema.load(request.get_json(silent=True) or {})
    transfer = dispatch_transfer(dealer, transfer_id, payload.get("notes"))
    return jsonify({"transfer": _transfer_schema.dump(transfer)}), 200


@transfers_bp.post("/<int:transfer_id>/receive")
@verified_dealer_required
@idempotent("transfers.receive")
def receive(transfer_id: int):
    dealer = get_current_dealer()
    payload = _notes_schema.load(request.get_json(silent=True) or {})
    transfer = receive_transfer(dealer, transfer_id, payload.get("notes"))
    return jsonify({"transfer": _transfer_schema.dump(transfer)}), 200


@transfers_bp.post("/<int:transfer_id>/cancel")
@verified_dealer_required
@idempotent("transfers.cancel")
def cancel(transfer_id: int):
    dealer = get_current_dealer()
    payload = _notes_schema.load(request.get_json(silent=True) or {})
    transfer = cancel_transfer(dealer, transfer_id, payload.get("notes"))
    return jsonify({"transfer": _transfer_schema.dump(transfer)}), 200


@transfers_bp.post("/<int:transfer_id>/dispute")
@verified_dealer_required
@idempotent("transfers.dispute")
def dispute(transfer_id: int):
    dealer = get_current_dealer()
    payload = _notes_schema.load(request.get_json(silent=True) or {})
    transfer = dispute_transfer(dealer, transfer_id, payload.get("notes"))
    return jsonify({"transfer": _transfer_schema.dump(transfer)}), 200
