"""Super Admin routes for dealer verification, account suspension, audit logs, and dispute resolution."""

from flask import jsonify, request
from app.blueprints.admin import admin_bp
from app.schemas.dealer_schema import AdminSuspendSchema, AdminVerifySchema, DealerPrivateSchema
from app.schemas.transfer_schema import TransferRequestSchema
from app.security import get_current_dealer, roles_required
from app.services.dealer_service import (
    list_all_dealers,
    list_audit_logs,
    list_pending_dealers,
    set_dealer_account_status,
    verify_dealer,
)
from app.services.transfer_service import admin_resolve_dispute
from app.utils import get_pagination_params, pagination_meta

_dealer_schema = DealerPrivateSchema()
_dealer_list_schema = DealerPrivateSchema(many=True)
_verify_schema = AdminVerifySchema()
_suspend_schema = AdminSuspendSchema()
_transfer_schema = TransferRequestSchema()


@admin_bp.get("/dealers/pending")
@roles_required("SUPER_ADMIN")
def pending_dealers():
    """List dealerships awaiting admin verification."""
    page, per_page = get_pagination_params()
    paginated = list_pending_dealers(page, per_page)
    return (
        jsonify({"dealers": _dealer_list_schema.dump(paginated.items), "pagination": pagination_meta(paginated)}),
        200,
    )


@admin_bp.get("/dealers")
@roles_required("SUPER_ADMIN")
def all_dealers():
    """List all dealerships for admin management."""
    page, per_page = get_pagination_params()
    paginated = list_all_dealers(request.args.get("verification_status"), request.args.get("q"), page, per_page)
    return (
        jsonify({"dealers": _dealer_list_schema.dump(paginated.items), "pagination": pagination_meta(paginated)}),
        200,
    )


@admin_bp.post("/dealers/<int:dealer_pk>/verify")
@roles_required("SUPER_ADMIN")
def verify_dealer_route(dealer_pk: int):
    """Verify or reject a pending dealership."""
    admin = get_current_dealer()
    payload = _verify_schema.load(request.get_json() or {})
    dealer = verify_dealer(admin, dealer_pk, payload["decision"], payload.get("notes"))
    return jsonify({"dealer": _dealer_schema.dump(dealer)}), 200


@admin_bp.post("/dealers/<int:dealer_pk>/suspend")
@roles_required("SUPER_ADMIN")
def suspend_dealer_route(dealer_pk: int):
    """Suspend or reactivate a dealership account."""
    admin = get_current_dealer()
    payload = _suspend_schema.load(request.get_json() or {})
    dealer = set_dealer_account_status(admin, dealer_pk, payload["account_status"], payload.get("reason"))
    return jsonify({"dealer": _dealer_schema.dump(dealer)}), 200


@admin_bp.get("/audit-logs")
@roles_required("SUPER_ADMIN")
def get_audit_logs():
    """View security and workflow audit logs."""
    page, per_page = get_pagination_params()
    paginated = list_audit_logs(page, per_page)
    logs = [
        {
            "id": l.id,
            "actor_id": l.actor_id,
            "action": l.action,
            "entity_type": l.entity_type,
            "entity_id": l.entity_id,
            "metadata": l.metadata_json,
            "timestamp": l.timestamp.isoformat(),
        }
        for l in paginated.items
    ]
    return jsonify({"audit_logs": logs, "pagination": pagination_meta(paginated)}), 200


@admin_bp.post("/transfers/<int:transfer_id>/resolve")
@roles_required("SUPER_ADMIN")
def resolve_disputed_transfer(transfer_id: int):
    """Resolve a DISPUTED transfer as COMPLETE or REVERT."""
    admin = get_current_dealer()
    body = request.get_json() or {}
    transfer = admin_resolve_dispute(admin, transfer_id, body.get("resolution", ""), body.get("notes"))
    return jsonify({"transfer": _transfer_schema.dump(transfer)}), 200
