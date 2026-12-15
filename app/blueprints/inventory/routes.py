"""Inventory routes: bike models, physical vehicles, search, and photo uploads."""

from flask import jsonify, request
from app.blueprints.inventory import inventory_bp
from app.schemas.bike_schema import (
    BikeCreateSchema,
    BikeModelCreateSchema,
    BikeModelSchema,
    BikePhotoSchema,
    BikePrivateSchema,
    BikePublicSchema,
    BikeUpdateSchema,
)
from app.security import get_current_dealer, roles_required, verified_dealer_required
from app.services.inventory_service import (
    add_bike_photos,
    archive_bike,
    create_bike,
    create_bike_model,
    delete_bike_photo,
    get_bike,
    list_bike_models,
    publish_bike,
    search_bikes,
    update_bike,
)
from app.utils import get_pagination_params, pagination_meta

_model_create_schema = BikeModelCreateSchema()
_model_schema = BikeModelSchema()
_model_list_schema = BikeModelSchema(many=True)
_bike_create_schema = BikeCreateSchema()
_bike_update_schema = BikeUpdateSchema()
_bike_public_schema = BikePublicSchema()
_bike_private_schema = BikePrivateSchema()
_bike_public_list_schema = BikePublicSchema(many=True)
_bike_private_list_schema = BikePrivateSchema(many=True)
_photo_list_schema = BikePhotoSchema(many=True)


@inventory_bp.post("/bike-models")
@roles_required("VERIFIED_DEALER", "SUPER_ADMIN")
def create_model():
    """Create a two-wheeler model catalog entry."""
    actor = get_current_dealer()
    payload = _model_create_schema.load(request.get_json() or {})
    model = create_bike_model(payload, actor.id)
    return jsonify({"bike_model": _model_schema.dump(model)}), 201


@inventory_bp.get("/bike-models")
@roles_required("VERIFIED_DEALER", "SUPER_ADMIN", "PENDING_DEALER")
def get_models():
    """List two-wheeler model catalog entries."""
    page, per_page = get_pagination_params()
    paginated = list_bike_models(request.args.get("q"), page, per_page)
    return (
        jsonify({"bike_models": _model_list_schema.dump(paginated.items), "pagination": pagination_meta(paginated)}),
        200,
    )


@inventory_bp.post("/bikes")
@verified_dealer_required
def add_bike():
    """Add an individual physical motorcycle or scooter to own inventory."""
    dealer = get_current_dealer()
    payload = _bike_create_schema.load(request.get_json() or {})
    bike = create_bike(dealer, payload)
    return jsonify({"bike": _bike_private_schema.dump(bike)}), 201


@inventory_bp.get("/bikes")
@verified_dealer_required
def list_bikes():
    """Search and filter network inventory (or own inventory with own_only=true)."""
    viewer = get_current_dealer()
    page, per_page = get_pagination_params()
    paginated = search_bikes(viewer, request.args, page, per_page)
    own_only = str(request.args.get("own_only", "")).lower() in ("true", "1", "yes")
    schema = _bike_private_list_schema if own_only else _bike_public_list_schema
    return jsonify({"bikes": schema.dump(paginated.items), "pagination": pagination_meta(paginated)}), 200


@inventory_bp.get("/bikes/<int:bike_id>")
@verified_dealer_required
def get_bike_detail(bike_id: int):
    """Get a single vehicle's details (serials unmasked only for owner/admin)."""
    viewer = get_current_dealer()
    bike = get_bike(bike_id)
    is_privileged = bike.dealer_id == viewer.id or viewer.role == "SUPER_ADMIN"
    schema = _bike_private_schema if is_privileged else _bike_public_schema
    return jsonify({"bike": schema.dump(bike)}), 200


@inventory_bp.put("/bikes/<int:bike_id>")
@verified_dealer_required
def edit_bike(bike_id: int):
    """Update own vehicle listing."""
    dealer = get_current_dealer()
    payload = _bike_update_schema.load(request.get_json() or {})
    bike = update_bike(dealer, bike_id, payload)
    return jsonify({"bike": _bike_private_schema.dump(bike)}), 200


@inventory_bp.delete("/bikes/<int:bike_id>")
@verified_dealer_required
def delete_bike(bike_id: int):
    """Archive/remove own vehicle listing (SOLD_OR_REMOVED)."""
    dealer = get_current_dealer()
    bike = archive_bike(dealer, bike_id)
    return jsonify({"bike": _bike_private_schema.dump(bike)}), 200


@inventory_bp.post("/bikes/<int:bike_id>/photos")
@verified_dealer_required
def upload_photos(bike_id: int):
    """Upload or replace a side photograph (FRONT, BACK, LEFT, RIGHT) for an owned vehicle."""
    dealer = get_current_dealer()
    files = request.files.getlist("photos")
    if not files and "photo" in request.files:
        files = [request.files["photo"]]
    image_type = request.form.get("image_type", "PRIMARY")
    image_side = request.form.get("image_side", "FRONT")
    photos = add_bike_photos(dealer, bike_id, files, image_type=image_type, image_side=image_side)
    return jsonify({"photos": _photo_list_schema.dump(photos)}), 201


@inventory_bp.delete("/bikes/<int:bike_id>/photos/<string:side>")
@verified_dealer_required
def remove_photo(bike_id: int, side: str):
    """Delete an individual side photograph for an owned vehicle."""
    dealer = get_current_dealer()
    delete_bike_photo(dealer, bike_id, side)
    return jsonify({"message": f"{side.upper()} photograph deleted."}), 200


@inventory_bp.post("/bikes/<int:bike_id>/publish")
@verified_dealer_required
def publish_vehicle(bike_id: int):
    """Publish a DRAFT vehicle after verifying all 4 side photographs exist."""
    dealer = get_current_dealer()
    bike = publish_bike(dealer, bike_id)
    return jsonify({"bike": _bike_private_schema.dump(bike)}), 200
