"""Inquiry routes for inter-dealer vehicle inquiries."""

from flask import jsonify, request
from app.blueprints.inquiries import inquiries_bp
from app.schemas.inquiry_schema import InquiryCreateSchema, InquiryRespondSchema, InquirySchema
from app.security import get_current_dealer, verified_dealer_required
from app.services.inquiry_service import (
    create_inquiry,
    get_inquiry_for_dealer,
    list_inquiries,
    respond_to_inquiry,
)
from app.utils import get_pagination_params, pagination_meta

_create_schema = InquiryCreateSchema()
_respond_schema = InquiryRespondSchema()
_inquiry_schema = InquirySchema()
_inquiry_list_schema = InquirySchema(many=True)


@inquiries_bp.post("")
@verified_dealer_required
def post_inquiry():
    """Create a new inquiry for a partner dealer's vehicle."""
    dealer = get_current_dealer()
    payload = _create_schema.load(request.get_json() or {})
    inquiry = create_inquiry(dealer, payload["bike_id"], payload["message"])
    return jsonify({"inquiry": _inquiry_schema.dump(inquiry)}), 201


@inquiries_bp.get("")
@verified_dealer_required
def get_inquiries():
    """List sent or received inquiries."""
    dealer = get_current_dealer()
    page, per_page = get_pagination_params()
    paginated = list_inquiries(dealer, request.args.get("direction"), request.args.get("status"), page, per_page)
    return (
        jsonify({"inquiries": _inquiry_list_schema.dump(paginated.items), "pagination": pagination_meta(paginated)}),
        200,
    )


@inquiries_bp.get("/<int:inquiry_id>")
@verified_dealer_required
def get_inquiry(inquiry_id: int):
    """Get a single inquiry."""
    dealer = get_current_dealer()
    inquiry = get_inquiry_for_dealer(dealer, inquiry_id)
    return jsonify({"inquiry": _inquiry_schema.dump(inquiry)}), 200


@inquiries_bp.post("/<int:inquiry_id>/respond")
@verified_dealer_required
def respond_inquiry(inquiry_id: int):
    """Reply, accept, reject, or close an inquiry."""
    dealer = get_current_dealer()
    payload = _respond_schema.load(request.get_json() or {})
    inquiry = respond_to_inquiry(dealer, inquiry_id, payload["action"], payload.get("reply_message"))
    return jsonify({"inquiry": _inquiry_schema.dump(inquiry)}), 200
